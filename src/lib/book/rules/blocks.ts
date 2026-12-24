import {
    type ContentBlock,
    isContentBlock,
    type MarkdownBlock,
    parseMarkdownBlocks,
} from '~/lib/book/markdown';
import { BlockKind } from '~/lib/book/snapshot';

export interface Heading {
    readonly level: number;
    readonly text: string;
}

export interface SourceBlock {
    readonly lines: readonly string[];
    readonly parts: readonly ContentBlock[];
}

const HEADING_MARKS = /^#{1,6}[\t ]+/u;
const BOLD = '**';

export function blockOf(...lines: string[]): SourceBlock {
    return {
        lines,
        parts: parseMarkdownBlocks(lines.join('\n')).filter(isContentBlock),
    };
}

export function blockText(block: SourceBlock): string {
    return block.lines.join(' ');
}

export function boldBlock(text: string): SourceBlock {
    return blockOf(`${BOLD}${text}${BOLD}`);
}

export function headingBlock(level: number, text: string): SourceBlock {
    return blockOf(`${'#'.repeat(level)} ${text}`);
}

export function headingOf(block: SourceBlock): Heading | null {
    const [part, ...otherParts] = block.parts;
    const [line, ...otherLines] = block.lines;
    if (
        line === undefined ||
        otherLines.length > 0 ||
        otherParts.length > 0 ||
        part?.kind !== BlockKind.Heading ||
        part.level === null
    ) {
        return null;
    }
    const marks = HEADING_MARKS.exec(line)?.[0];
    return marks === undefined
        ? null
        : { level: part.level, text: stripBold(line.slice(marks.length)) };
}

export function isFencedCode(block: SourceBlock): boolean {
    return block.parts[0]?.kind === BlockKind.Code;
}

export function isQuote(block: SourceBlock): boolean {
    return block.parts[0]?.kind === BlockKind.Quote;
}

export function isTable(block: SourceBlock): boolean {
    return (
        block.parts.length > 0 &&
        block.parts.every((part) => part.kind === BlockKind.TableRow)
    );
}

export function joinBlocks(blocks: readonly SourceBlock[]): string {
    return blocks.length === 0
        ? ''
        : `${blocks.map((block) => block.lines.join('\n')).join('\n\n')}\n`;
}

export function sourceBlocksOf(markdown: string): SourceBlock[] {
    const groups: MarkdownBlock[][] = [];
    for (const block of parseMarkdownBlocks(markdown)) {
        const group = groups.at(-1);
        if (group?.at(-1)?.endLine === block.line - 1) {
            group.push(block);
        } else {
            groups.push([block]);
        }
    }
    return groups.map((group) => ({
        lines: group.flatMap((block) => block.source.split('\n')),
        parts: group.filter(isContentBlock),
    }));
}

export function stripBold(text: string): string {
    const trimmed = text.trim();
    const isWrapped =
        trimmed.startsWith(BOLD) &&
        trimmed.endsWith(BOLD) &&
        trimmed.split(BOLD).length - 1 === 2;
    return isWrapped
        ? trimmed.slice(BOLD.length, -BOLD.length).trim()
        : trimmed.replaceAll(BOLD, '').trim();
}
