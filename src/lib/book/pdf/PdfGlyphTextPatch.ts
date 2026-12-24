import { reverseGlyphText } from '~/lib/book/pdf/cmapOrder';

interface Replacement {
    readonly dictionary: string;
    readonly objectNumber: number;
    readonly stream: Uint8Array;
}

const PATCH_MARK = '/GlyphTextOrder true';
const TO_UNICODE = /\/ToUnicode\s+(\d+)\s+\d+\s+R/gu;
const OBJECT_FOOTER = '\nendstream\nendobj\n';
const CHUNK = 8192;

export class PdfPatchError extends Error {
    constructor(reason: string) {
        super(`The PDF text map could not be patched: ${reason}`);
        this.name = 'PdfPatchError';
    }
}

export async function patchGlyphText(bytes: Uint8Array): Promise<Uint8Array> {
    const text = binaryString(bytes);
    const startOffset = lastStartXref(text);
    const section = xrefChain(text, startOffset);
    if (section.trailer.includes(PATCH_MARK)) return bytes;
    const replacements: Replacement[] = [];
    const numbers = new Set(
        [...text.matchAll(TO_UNICODE)].map((match) => Number(match[1])),
    );
    for (const objectNumber of numbers) {
        const replacement = await reversedStream(
            bytes,
            text,
            objectNumber,
            section.offsets,
        );
        if (replacement) replacements.push(replacement);
    }
    return replacements.length === 0
        ? bytes
        : appendUpdate(bytes, replacements, section.trailer, startOffset);
}

async function appendUpdate(
    bytes: Uint8Array,
    replacements: readonly Replacement[],
    trailer: string,
    previous: number,
): Promise<Uint8Array> {
    const encoder = new TextEncoder();
    const parts: Uint8Array[] = [bytes, encoder.encode('\n')];
    let position = bytes.length + 1;
    const offsets: [number, number][] = [];
    for (const { dictionary, objectNumber, stream } of replacements) {
        const head = encoder.encode(
            `${objectNumber} 0 obj\n${dictionary}\nstream\n`,
        );
        const foot = encoder.encode(OBJECT_FOOTER);
        offsets.push([objectNumber, position]);
        parts.push(head, stream, foot);
        position += head.length + stream.length + foot.length;
    }
    const entries = offsets
        .map(
            ([number, offset]) =>
                `${number} 1\n${String(offset).padStart(10, '0')} 00000 n \n`,
        )
        .join('');
    const prevTrailer = trailer
        .replace(/\/Prev\s+\d+/u, '')
        .replace(/>>\s*$/u, () => `${PATCH_MARK}/Prev ${previous}>>`);
    parts.push(
        encoder.encode(
            `xref\n${entries}trailer\n${prevTrailer}\nstartxref\n${position}\n%%EOF\n`,
        ),
    );
    return concat(parts);
}

function binaryString(bytes: Uint8Array): string {
    let result = '';
    for (let index = 0; index < bytes.length; index += CHUNK) {
        result += String.fromCodePoint(...bytes.subarray(index, index + CHUNK));
    }
    return result;
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
    const result = new Uint8Array(
        parts.reduce((sum, part) => sum + part.length, 0),
    );
    let at = 0;
    for (const part of parts) {
        result.set(part, at);
        at += part.length;
    }
    return result;
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
    return pipe(bytes, new CompressionStream('deflate'));
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
    return pipe(bytes, new DecompressionStream('deflate'));
}

function lastStartXref(text: string): number {
    const index = text.lastIndexOf('startxref');
    const offset = Number(/^\s*(\d+)/u.exec(text.slice(index + 9))?.[1]);
    if (index === -1 || Number.isNaN(offset)) {
        throw new PdfPatchError('no startxref');
    }
    return offset;
}

async function pipe(
    bytes: Uint8Array,
    transform: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
    const writer = transform.writable.getWriter();
    const written = writer.write(new Uint8Array(bytes));
    const closed = writer.close();
    const chunks: Uint8Array[] = [];
    const reader = transform.readable.getReader();
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
    }
    await Promise.all([written, closed]);
    return concat(chunks);
}

async function reversedStream(
    bytes: Uint8Array,
    text: string,
    objectNumber: number,
    offsets: ReadonlyMap<number, number>,
): Promise<null | Replacement> {
    const offset = offsets.get(objectNumber);
    const header = `${objectNumber} 0 obj`;
    if (offset === undefined || !text.startsWith(header, offset)) {
        throw new PdfPatchError(`object ${objectNumber} is not where expected`);
    }
    const streamIndex = text.indexOf('stream', offset);
    const dictionary = text.slice(offset + header.length, streamIndex).trim();
    const length = Number(
        /\/Length\s+(\d+)(?!\s+\d+\s+R)/u.exec(dictionary)?.[1],
    );
    if (Number.isNaN(length)) {
        throw new PdfPatchError(`object ${objectNumber} has no direct length`);
    }
    const lineEnd = text.startsWith('\r\n', streamIndex + 6) ? 8 : 7;
    const start = streamIndex + lineEnd;
    const raw = bytes.subarray(start, start + length);
    const isFlate = dictionary.includes('/FlateDecode');
    const content = isFlate ? await inflate(raw) : raw;
    const reversed = reverseGlyphText(binaryString(content));
    if (reversed === null) return null;
    const encoded = Uint8Array.from(
        reversed,
        (char) => char.codePointAt(0) ?? 0,
    );
    const stream = isFlate ? await deflate(encoded) : encoded;
    return {
        dictionary: dictionary.replace(
            /\/Length\s+\d+/u,
            () => `/Length ${stream.length}`,
        ),
        objectNumber,
        stream,
    };
}

function xrefChain(
    text: string,
    start: number,
): { offsets: Map<number, number>; trailer: string } {
    const offsets = new Map<number, number>();
    let trailer = '';
    let at: null | number = start;
    while (at !== null) {
        if (!text.startsWith('xref', at)) {
            throw new PdfPatchError('only classic xref tables are supported');
        }
        const trailerIndex = text.indexOf('trailer', at);
        const lines = text
            .slice(at + 4, trailerIndex)
            .trim()
            .split(/\s*\n\s*/u);
        let first = 0;
        let remaining = 0;
        for (const line of lines) {
            const tokens = line.trim().split(/\s+/u);
            if (remaining === 0 && tokens.length === 2) {
                first = Number(tokens[0]);
                remaining = Number(tokens[1]);
            } else if (tokens.length >= 3 && remaining > 0) {
                if (tokens[2] === 'n' && !offsets.has(first)) {
                    offsets.set(first, Number(tokens[0]));
                }
                first += 1;
                remaining -= 1;
            }
        }
        const end = text.indexOf('startxref', trailerIndex);
        const dictionary = text.slice(trailerIndex + 7, end).trim();
        if (trailer === '') trailer = dictionary;
        const previous = /\/Prev\s+(\d+)/u.exec(dictionary)?.[1];
        at = previous === undefined ? null : Number(previous);
    }
    return { offsets, trailer };
}
