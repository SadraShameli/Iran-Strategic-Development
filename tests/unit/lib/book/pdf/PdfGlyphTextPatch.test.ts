import { deflateSync, inflateSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import {
    patchGlyphText,
    PdfPatchError,
} from '~/lib/book/pdf/PdfGlyphTextPatch';

const CMAP = 'beginbfchar\n<0001> <0644>\n<0002> <06440627>\nendbfchar';

function appendedStream(bytes: Uint8Array, isCompressed: boolean): string {
    const text = Buffer.from(bytes).toString('latin1');
    const object = text.lastIndexOf('3 0 obj');
    const start = text.indexOf('stream\n', object) + 7;
    const end = text.indexOf('\nendstream', start);
    const data = Buffer.from(text.slice(start, end), 'latin1');
    return (isCompressed ? inflateSync(data) : data).toString('latin1');
}

function pdfWith(cmap: string, isCompressed: boolean): Uint8Array {
    const body = isCompressed
        ? deflateSync(Buffer.from(cmap))
        : Buffer.from(cmap);
    const filter = isCompressed ? '/Filter /FlateDecode ' : '';
    const objects = [
        '1 0 obj\n<</Type /Catalog>>\nendobj\n',
        '2 0 obj\n<</Type /Font /ToUnicode 3 0 R>>\nendobj\n',
    ];
    const head = '%PDF-1.7\n';
    const offsets: number[] = [];
    let text = head;
    for (const object of objects) {
        offsets.push(text.length);
        text += object;
    }
    offsets.push(text.length);
    const stream = Buffer.concat([
        Buffer.from(
            `${text}3 0 obj\n<<${filter}/Length ${body.length}>>\nstream\n`,
            'latin1',
        ),
        body,
        Buffer.from('\nendstream\nendobj\n'),
    ]);
    const xrefAt = stream.length;
    const rows = offsets
        .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
        .join('');
    return Buffer.concat([
        stream,
        Buffer.from(
            `xref\n0 4\n0000000000 65535 f \n${rows}trailer\n<</Size 4/Root 1 0 R>>\nstartxref\n${xrefAt}\n%%EOF\n`,
        ),
    ]);
}

describe('patchGlyphText', () => {
    it.each([true, false])(
        'appends a corrected text map when compressed is %s',
        async (isCompressed) => {
            const original = pdfWith(CMAP, isCompressed);

            const patched = await patchGlyphText(original);

            expect(Buffer.from(patched).subarray(0, original.length)).toEqual(
                Buffer.from(original),
            );
            expect(appendedStream(patched, isCompressed)).toContain(
                '<0002> <06270644>',
            );
            const text = Buffer.from(patched).toString('latin1');
            const startxref = Number(
                /startxref\n(\d+)\n%%EOF\n$/u.exec(text)?.[1],
            );
            expect(text.startsWith('xref', startxref)).toBe(true);
            const previous = /startxref\n(\d+)\n%%EOF\n$/u.exec(
                Buffer.from(original).toString('latin1'),
            )?.[1];
            expect(text.slice(startxref)).toContain(`/Prev ${previous}`);
        },
    );

    it('returns the same bytes when no glyph needs correcting', async () => {
        const original = pdfWith('beginbfchar\n<0001> <0644>\nendbfchar', true);

        expect(await patchGlyphText(original)).toBe(original);
    });

    it('refuses a file without a classic cross-reference table', async () => {
        await expect(
            patchGlyphText(
                new TextEncoder().encode('%PDF-1.7\nstartxref\n9\n'),
            ),
        ).rejects.toBeInstanceOf(PdfPatchError);
    });
});

describe('patchGlyphText twice', () => {
    it('does not reverse the same text map a second time', async () => {
        const once = await patchGlyphText(pdfWith(CMAP, true));

        expect(await patchGlyphText(once)).toBe(once);
    });
});
