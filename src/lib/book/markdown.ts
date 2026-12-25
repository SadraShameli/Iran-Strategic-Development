import { BlockKind } from '~/lib/book/snapshot';

export enum MarkupKind {
    ThematicBreak = 'thematic-break',
}

export interface ContentBlock extends MarkdownBlock {
    readonly kind: BlockKind;
}

export interface MarkdownBlock {
    readonly endLine: number;
    readonly kind: BlockKind | MarkupKind;
    readonly level: null | number;
    readonly line: number;
    readonly source: string;
    readonly text: string;
}

interface OpenBlock {
    endLine: number;
    readonly kind: BlockKind.ListItem | BlockKind.Paragraph | BlockKind.Quote;
    readonly line: number;
    readonly parts: string[];
}

interface OpenFence {
    readonly line: number;
    readonly lines: string[];
    readonly marker: string;
}

interface PendingBlock {
    endLine: number;
    readonly kind: BlockKind | MarkupKind;
    readonly level: null | number;
    readonly line: number;
    readonly textOf: () => string;
}

interface QuoteRun {
    firstBlank: null | number;
    hasBlock: boolean;
    lastLine: number;
}

const ATX_HEADING = /^ {0,3}(#{1,6})(?:[\t ]+(.*?))?(?:[\t ]+#+)?[\t ]*$/u;
const FENCE = /^ {0,3}(`{3,}(?!.*`)|~{3,})/u;
const SETEXT_UNDERLINE = /^ {0,3}(=+|-+)[\t ]*$/u;
const THEMATIC_BREAK =
    /^ {0,3}(?:(?:\*[\t ]*){3,}|(?:-[\t ]*){3,}|(?:_[\t ]*){3,})$/u;
const LIST_ITEM = /^ *(?:[*+-]|\d{1,9}[).])(?:[\t ]+(.*))?$/u;
const QUOTE = /^ {0,3}>[\t ]?(.*)$/u;
const TABLE_ROW = /^ {0,3}\|/u;
const TABLE_DELIMITER =
    /^ {0,3}\|?[\t ]*:?-+:?[\t ]*(?:\|[\t ]*:?-+:?[\t ]*)*\|?[\t ]*$/u;
const CELL_SEPARATOR = /(?<!\\)\|/u;
const WORD = /[\p{L}\p{N}]/u;
const TITLE_LEVEL = 1;
const TAB_STOP = ' '.repeat(4);

const CONTENT_KINDS = new Set<string>(Object.values(BlockKind));

class BlockReader {
    private readonly blocks: PendingBlock[] = [];
    private fence: null | OpenFence = null;
    private open: null | OpenBlock = null;
    private quoteRun: null | QuoteRun = null;
    private tableDelimiterPending = false;
    private tableOpen = false;

    constructor(private readonly lines: readonly string[]) {}

    private closeFence(endLine: number): void {
        const { fence } = this;
        if (fence === null) return;
        this.blocks.push({
            endLine,
            kind: BlockKind.Code,
            level: null,
            line: fence.line,
            textOf: () => fence.lines.join('\n'),
        });
        this.fence = null;
    }

    private endQuoteRun(): void {
        const run = this.quoteRun;
        this.quoteRun = null;
        if (typeof run?.firstBlank !== 'number') return;
        this.blocks.push({
            endLine: run.lastLine,
            kind: BlockKind.Quote,
            level: null,
            line: run.firstBlank,
            textOf: noText,
        });
    }

    private extend(open: OpenBlock, part: string, number: number): void {
        open.parts.push(part);
        open.endLine = number;
    }

    private flush(): void {
        const { open } = this;
        if (open === null) return;
        this.blocks.push({
            endLine: open.endLine,
            kind: open.kind,
            level: null,
            line: open.line,
            textOf: () => plainText(open.parts.join(' ')),
        });
        this.open = null;
    }

    private pushHeading(
        heading: RegExpExecArray,
        line: number,
        endLine: number,
    ): void {
        const content = heading[2] ?? '';
        this.blocks.push({
            endLine,
            kind: BlockKind.Heading,
            level: heading[1]?.length ?? 1,
            line,
            textOf: () => plainText(content),
        });
    }

    private readBlankQuote(run: QuoteRun, number: number): void {
        if (this.open !== null) {
            this.open.endLine = number;
            this.flush();
            return;
        }
        const last = this.blocks.at(-1);
        if (last !== undefined && run.hasBlock) {
            last.endLine = number;
        } else {
            run.firstBlank ??= number;
        }
    }

    private readFenced(line: string, number: number): void {
        if (this.fence === null) return;
        const closing = FENCE.exec(line)?.[1];
        const { marker } = this.fence;
        if (
            closing !== undefined &&
            closing.startsWith(marker.charAt(0)) &&
            closing.length >= marker.length &&
            line.trim() === closing
        ) {
            this.closeFence(number);
        } else {
            this.fence.lines.push(line);
        }
    }

    private readLine(line: string, number: number, next: string): void {
        if (this.fence !== null) {
            this.readFenced(line, number);
            return;
        }
        if (line.trim() === '') {
            this.flush();
            this.endQuoteRun();
            this.tableOpen = false;
            return;
        }
        if (this.readTable(line, number, next)) return;
        const fence = FENCE.exec(line)?.[1];
        if (fence !== undefined) {
            this.startOver();
            this.fence = { line: number, lines: [], marker: fence };
            return;
        }
        const underline = SETEXT_UNDERLINE.exec(line)?.[1];
        if (
            underline !== undefined &&
            this.open?.kind === BlockKind.Paragraph
        ) {
            const { line: start, parts } = this.open;
            this.open = null;
            this.blocks.push({
                endLine: number,
                kind: BlockKind.Heading,
                level: underline.startsWith('=') ? 1 : 2,
                line: start,
                textOf: () => plainText(parts.join(' ')),
            });
            return;
        }
        const heading = ATX_HEADING.exec(line);
        if (heading !== null) {
            this.startOver();
            this.pushHeading(heading, number, number);
            return;
        }
        if (THEMATIC_BREAK.test(line)) {
            this.startOver();
            this.blocks.push({
                endLine: number,
                kind: MarkupKind.ThematicBreak,
                level: null,
                line: number,
                textOf: noText,
            });
            return;
        }
        if (this.readQuote(line, number)) return;
        const item = LIST_ITEM.exec(line);
        if (item !== null) {
            this.startOver();
            this.open = {
                endLine: number,
                kind: BlockKind.ListItem,
                line: number,
                parts: [item[1] ?? ''],
            };
            return;
        }
        if (this.open === null) {
            this.endQuoteRun();
            this.open = {
                endLine: number,
                kind: BlockKind.Paragraph,
                line: number,
                parts: [line],
            };
        } else {
            this.extend(this.open, line, number);
        }
    }

    private readQuote(line: string, number: number): boolean {
        const quoted = QUOTE.exec(line)?.[1];
        if (quoted === undefined) return false;
        if (this.open !== null && this.open.kind !== BlockKind.Quote) {
            this.flush();
        }
        this.quoteRun ??= {
            firstBlank: null,
            hasBlock: false,
            lastLine: number,
        };
        const run = this.quoteRun;
        run.lastLine = number;
        if (quoted.trim() === '') {
            this.readBlankQuote(run, number);
            return true;
        }
        const start = run.firstBlank ?? number;
        run.firstBlank = null;
        run.hasBlock = true;
        const heading = ATX_HEADING.exec(quoted);
        if (heading !== null) {
            this.flush();
            this.pushHeading(heading, start, number);
        } else if (this.open === null) {
            this.open = {
                endLine: number,
                kind: BlockKind.Quote,
                line: start,
                parts: [quoted],
            };
        } else {
            this.extend(this.open, quoted, number);
        }
        return true;
    }

    private readTable(line: string, number: number, next: string): boolean {
        if (this.tableDelimiterPending) {
            this.tableDelimiterPending = false;
            const header = this.blocks.at(-1);
            if (header !== undefined) header.endLine = number;
            return true;
        }
        if (!TABLE_ROW.test(line)) {
            this.tableOpen = false;
            return false;
        }
        if (!this.tableOpen) {
            if (!TABLE_DELIMITER.test(next) || TABLE_DELIMITER.test(line))
                return false;
            this.startOver();
            this.tableOpen = true;
            this.tableDelimiterPending = true;
        }
        this.blocks.push({
            endLine: number,
            kind: BlockKind.TableRow,
            level: null,
            line: number,
            textOf: () => tableRowText(line),
        });
        return true;
    }

    private startOver(): void {
        this.flush();
        this.endQuoteRun();
    }

    read(): MarkdownBlock[] {
        for (const [index, rawLine] of this.lines.entries()) {
            this.readLine(
                rawLine.replaceAll('\t', () => TAB_STOP),
                index + 1,
                this.lines[index + 1] ?? '',
            );
        }
        this.closeFence(this.lines.length);
        this.startOver();
        return this.blocks.map((block) => finished(block, this.lines));
    }
}

export function countWords(text: string): number {
    return text.split(/\s+/u).filter((word) => WORD.test(word)).length;
}

export function headingTitle(markdown: string): null | string {
    const heading = parseMarkdownBlocks(markdown).find(
        (block) =>
            block.kind === BlockKind.Heading && block.level === TITLE_LEVEL,
    );
    return heading?.text ?? null;
}

export function isContentBlock(block: MarkdownBlock): block is ContentBlock {
    return CONTENT_KINDS.has(block.kind);
}

export function parseMarkdownBlocks(source: string): MarkdownBlock[] {
    const lines = source.split(/\r?\n/u);
    if (lines.at(-1) === '') lines.pop();
    return new BlockReader(lines).read();
}

export function plainText(inline: string): string {
    return inline
        .replaceAll(/!\[([^\]]*)\]\([^)]*\)/gu, '$1')
        .replaceAll(/\[([^\]]*)\]\([^)]*\)/gu, '$1')
        .replaceAll(/<((?:https?|mailto):[^>\s]+)>/gu, '$1')
        .replaceAll(/<\/?[a-z][^>]*>/giu, '')
        .replaceAll(/(`+)(.+?)\1/gu, '$2')
        .replaceAll(/(?<!\\)(\*\*|__)(.+?)(?<!\\)\1/gu, '$2')
        .replaceAll(/(?<!\\)~~(.+?)(?<!\\)~~/gu, '$1')
        .replaceAll(/(?<!\\)\*(?!\s)(.+?)(?<![\s\\])\*/gu, '$1')
        .replaceAll(
            /(?<![\p{L}\p{N}\\])_(?!\s)(.+?)(?<!\s)_(?![\p{L}\p{N}])/gu,
            '$1',
        )
        .replaceAll(/\\([!#()*+.[\\\]_`{|}~-])/gu, '$1')
        .replaceAll(/\s+/gu, ' ')
        .trim();
}

function finished(
    { endLine, kind, level, line, textOf }: PendingBlock,
    lines: readonly string[],
): MarkdownBlock {
    let source: string | undefined;
    let text: string | undefined;
    return {
        endLine,
        kind,
        level,
        line,
        get source(): string {
            source ??= lines.slice(line - 1, endLine).join('\n');
            return source;
        },
        get text(): string {
            text ??= textOf();
            return text;
        },
    };
}

function noText(): string {
    return '';
}

function tableRowText(line: string): string {
    return line
        .trim()
        .replace(/^\|/u, '')
        .replace(/(?<!\\)\|$/u, '')
        .split(CELL_SEPARATOR)
        .map((cell) => plainText(cell))
        .join(' | ');
}
