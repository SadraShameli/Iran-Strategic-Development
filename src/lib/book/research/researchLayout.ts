import {
    isContentBlock,
    type MarkdownBlock,
    MarkupKind,
    parseMarkdownBlocks,
} from '~/lib/book/markdown';
import { inlineText } from '~/lib/book/research/researchInline';
import { BlockKind } from '~/lib/book/snapshot';
import { textDirection } from '~/lib/book/textDirection';
import { TextDirection } from '~/lib/i18n/Locale';

export enum GroupKind {
    Break = 'break',
    Code = 'code',
    Heading = 'heading',
    List = 'list',
    Paragraph = 'paragraph',
    Quote = 'quote',
    Table = 'table',
}

export type GroupContent =
    | {
          readonly alignments: readonly CellAlignment[];
          readonly endLine: number;
          readonly header: readonly string[];
          readonly kind: GroupKind.Table;
          readonly line: number;
          readonly rows: readonly TableRow[];
      }
    | {
          readonly endLine: number;
          readonly heading: null | number;
          readonly kind: GroupKind.Heading;
          readonly level: number;
          readonly line: number;
          readonly source: string;
      }
    | {
          readonly endLine: number;
          readonly items: readonly ListEntry[];
          readonly kind: GroupKind.List;
          readonly line: number;
          readonly ordered: boolean;
      }
    | {
          readonly endLine: number;
          readonly kind: GroupKind.Break;
          readonly line: number;
      }
    | {
          readonly endLine: number;
          readonly kind: GroupKind.Code | GroupKind.Paragraph;
          readonly line: number;
          readonly source: string;
      }
    | {
          readonly endLine: number;
          readonly kind: GroupKind.Quote;
          readonly line: number;
          readonly paragraphs: readonly SourceSpan[];
      };

export interface ResearchChunk {
    readonly endLine: number;
    readonly groups: readonly ResearchGroup[];
    readonly index: number;
    readonly line: number;
    readonly size: number;
}

export type ResearchGroup = GroupContent & {
    readonly direction: TextDirection;
};

export interface ResearchHeading {
    readonly chunk: number;
    readonly level: number;
    readonly line: number;
    readonly text: string;
}

export interface ResearchLayout {
    readonly chunks: readonly ResearchChunk[];
    readonly headings: readonly ResearchHeading[];
}

type CellAlignment = 'center' | 'left' | 'right' | null;

interface ListEntry extends SourceSpan {
    readonly depth: number;
    readonly number: null | number;
}

interface Sized {
    readonly group: ResearchGroup;
    readonly size: number;
}

interface SizedContent {
    readonly group: GroupContent;
    readonly size: number;
}

interface SourceSpan {
    readonly endLine: number;
    readonly line: number;
    readonly source: string;
}

interface TableRow {
    readonly cells: readonly string[];
    readonly line: number;
}

interface Undirected extends SizedContent {
    readonly direction: null | TextDirection;
}

const DEFAULT_CHUNK_SIZE = 12_000;
const HARD_CHUNK_FACTOR = 3;
const INDENT_PER_LEVEL = 2;
const TAB_STOP = ' '.repeat(4);
const ESCAPED_BAR = String.raw`\|`;
const ATX_MARKS = /^ {0,3}(?:>[\t ]? {0,3})?#{1,6}(?:[\t ]+|$)/u;
const CLOSING_MARKS = /[\t ]+#+[\t ]*$/u;
const LIST_MARKER = /^([\t ]*)(?:[*+-]|\d{1,9}[).])(?:[\t ]+|$)/u;
const ORDERED_MARKER = /^[\t ]*(\d{1,9})[).]/u;
const TEXT_MARKER = /^[\t ]*(?:\+(?:[\t ]|$)|(?:[*-]|\d{1,9}[).])[\t ]*$)/u;
const UNREADABLE = /^(?:&nbsp;|[\s\\])*$/u;
const DRAWN_LINE = /^[\s*=_~\u{2010}-\u{2015}\u{2500}-\u{257F}-]{3,}$/u;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const ESCAPED_BAR_ROW = /^ {0,3}\\\|.*\\\|[\t ]*\\?$/u;
const QUOTE_MARK = /^ {0,3}>[\t ]?/u;
const FENCE_LINE = /^ {0,3}(`{3,}|~{3,})/u;
const CELL_SEPARATOR = /(?<!\\)\|/u;
const DELIMITER_CELL = /^\s*(:?)-+(:?)\s*$/u;

export function anchorLine(
    layout: ResearchLayout,
    line: number,
): null | number {
    const groups = layout.chunks.flatMap((chunk) => chunk.groups);
    const group =
        groups.find((candidate) => candidate.endLine >= line) ?? groups.at(-1);
    if (group === undefined) return null;
    if (line < group.line) return group.line;
    const spans = spansOf(group);
    return spans.findLast((span) => span.line <= line)?.line ?? group.line;
}

export function chunkOfLine(layout: ResearchLayout, line: number): number {
    const { chunks } = layout;
    let low = 0;
    let high = chunks.length - 1;
    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if ((chunks[middle]?.endLine ?? 0) < line) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return Math.max(0, low);
}

export function headingNamed(
    layout: ResearchLayout,
    text: string,
): null | ResearchHeading {
    const wanted = new Set([inlineText(text), text.trim()]);
    return layout.headings.find((heading) => wanted.has(heading.text)) ?? null;
}

export function layoutResearchDocument(
    body: string,
    firstLine: number,
    chunkSize = DEFAULT_CHUNK_SIZE,
): ResearchLayout {
    const offset = firstLine - 1;
    const sized = directed(
        [...contentsOf(parseMarkdownBlocks(body), offset)].map(
            ({ group, size }) => ({
                direction: textDirection(textOf(group)),
                group,
                size,
            }),
        ),
    );
    const chunks: ResearchChunk[] = [];
    const headings: ResearchHeading[] = [];
    let current: Sized[] = [];
    let size = 0;
    const close = (): void => {
        const [first] = current;
        const last = current.at(-1);
        if (first === undefined || last === undefined) return;
        chunks.push({
            endLine: last.group.endLine,
            groups: current.map((entry) => entry.group),
            index: chunks.length,
            line: first.group.line,
            size,
        });
        current = [];
        size = 0;
    };
    for (const entry of sized) {
        const title =
            entry.group.kind === GroupKind.Heading
                ? inlineText(entry.group.source)
                : '';
        const isListed = LETTER_OR_DIGIT.test(title);
        const group =
            isListed && entry.group.kind === GroupKind.Heading
                ? { ...entry.group, heading: headings.length }
                : entry.group;
        if (
            (size >= chunkSize && group.kind === GroupKind.Heading) ||
            size >= chunkSize * HARD_CHUNK_FACTOR
        ) {
            close();
        }
        if (isListed && group.kind === GroupKind.Heading) {
            headings.push({
                chunk: chunks.length,
                level: group.level,
                line: group.line,
                text: title,
            });
        }
        current.push({ group, size: entry.size });
        size += entry.size;
    }
    close();
    return { chunks, headings };
}

export function* readGroups(
    body: string,
    firstLine: number,
): Generator<GroupContent, void> {
    const contents = contentsOf(parseMarkdownBlocks(body), firstLine - 1);
    for (const { group } of contents) yield group;
}

export function sectionAt(
    layout: ResearchLayout,
    line: number,
): null | ResearchHeading {
    return layout.headings.findLast((heading) => heading.line <= line) ?? null;
}

function alignmentOf(cell: string): CellAlignment {
    const [, left = '', right = ''] = DELIMITER_CELL.exec(cell) ?? [];
    if (left && right) return 'center';
    if (right) return 'right';
    return left ? 'left' : null;
}

function cellsOf(row: string): string[] {
    const trimmed = row
        .trim()
        .replace(/^\|/u, '')
        .replace(/(?<!\\)\|$/u, '');
    return trimmed
        .split(CELL_SEPARATOR)
        .map((cell) => cell.trim().replaceAll(ESCAPED_BAR, '|'));
}

function codeOf(block: MarkdownBlock): string {
    const [opening = '', ...body] = block.source.split('\n');
    const marker = FENCE_LINE.exec(opening)?.[1] ?? '';
    const last = body.at(-1) ?? '';
    const closing = FENCE_LINE.exec(last)?.[1] ?? '';
    const isClosed = closing.startsWith(marker) && closing === last.trim();
    return (isClosed ? body.slice(0, -1) : body).join('\n');
}

function* contentsOf(
    blocks: readonly MarkdownBlock[],
    offset: number,
): Generator<SizedContent, void> {
    let index = 0;
    while (index < blocks.length) {
        const run = runOf(blocks, index);
        const members = blocks.slice(index, index + run);
        const group = groupOf(members, offset);
        if (group !== null) {
            const size = members.reduce(
                (sum, member) => sum + member.source.length,
                0,
            );
            yield { group, size };
        }
        index += run;
    }
}

function directed(groups: readonly Undirected[]): Sized[] {
    let previous =
        groups.find((entry) => entry.direction !== null)?.direction ??
        TextDirection.RightToLeft;
    return groups.map(({ direction, group, size }) => {
        previous = direction ?? previous;
        return { group: { ...group, direction: previous }, size };
    });
}

function escapedTableOf(
    block: MarkdownBlock,
    offset: number,
): GroupContent | null {
    const lines = block.source.split('\n');
    if (lines.some((line) => !ESCAPED_BAR_ROW.test(line))) return null;
    const rows = parseMarkdownBlocks(
        lines.map((line) => unescapedRow(line)).join('\n'),
    );
    return rows.every((row) => row.kind === BlockKind.TableRow)
        ? tableOf(rows, block.line + offset - 1)
        : null;
}

function groupOf(
    members: readonly MarkdownBlock[],
    offset: number,
): GroupContent | null {
    const [first] = members;
    const last = members.at(-1);
    if (first === undefined || last === undefined) return null;
    const line = first.line + offset;
    const endLine = last.endLine + offset;
    if (first.kind === MarkupKind.ThematicBreak) {
        return { endLine, kind: GroupKind.Break, line };
    }
    if (!isContentBlock(first)) return null;
    switch (first.kind) {
        case BlockKind.Code: {
            return {
                endLine,
                kind: GroupKind.Code,
                line,
                source: codeOf(first),
            };
        }
        case BlockKind.Heading: {
            const source = headingSource(first);
            if (UNREADABLE.test(source)) return null;
            return DRAWN_LINE.test(source)
                ? { endLine, kind: GroupKind.Break, line }
                : {
                      endLine,
                      heading: null,
                      kind: GroupKind.Heading,
                      level: first.level ?? 1,
                      line,
                      source,
                  };
        }
        case BlockKind.ListItem: {
            if (TEXT_MARKER.test(first.source)) {
                return {
                    endLine,
                    kind: GroupKind.Paragraph,
                    line,
                    source: first.source.trim(),
                };
            }
            return {
                endLine,
                items: members.map((member) => listEntryOf(member, offset)),
                kind: GroupKind.List,
                line,
                ordered: ORDERED_MARKER.test(first.source),
            };
        }
        case BlockKind.Paragraph: {
            if (UNREADABLE.test(first.source)) return null;
            const table = escapedTableOf(first, offset);
            if (table !== null) return table;
            return {
                endLine,
                kind: GroupKind.Paragraph,
                line,
                source: first.source,
            };
        }
        case BlockKind.Quote: {
            const paragraphs = members.flatMap((member) =>
                quoteParagraphs(member, offset),
            );
            const [start] = paragraphs;
            return start === undefined
                ? null
                : {
                      endLine,
                      kind: GroupKind.Quote,
                      line: start.line,
                      paragraphs,
                  };
        }
        case BlockKind.TableRow: {
            return tableOf(members, offset);
        }
    }
}

function headingSource(block: MarkdownBlock): string {
    const lines = block.source.split('\n');
    const marked = lines.find((line) => ATX_MARKS.test(line));
    return marked === undefined
        ? lines.slice(0, -1).join('\n').trim()
        : marked.replace(ATX_MARKS, '').replace(CLOSING_MARKS, '').trim();
}

function isContinuation(
    first: MarkdownBlock,
    previous: MarkdownBlock,
    candidate: MarkdownBlock,
): boolean {
    if (candidate.kind !== first.kind) return false;
    return first.kind === BlockKind.ListItem
        ? !TEXT_MARKER.test(first.source) &&
              !TEXT_MARKER.test(candidate.source) &&
              ORDERED_MARKER.test(candidate.source) ===
                  ORDERED_MARKER.test(first.source)
        : (first.kind === BlockKind.Quote ||
              first.kind === BlockKind.TableRow) &&
              candidate.line === previous.endLine + 1;
}

function listEntryOf(block: MarkdownBlock, offset: number): ListEntry {
    const indent = (LIST_MARKER.exec(block.source)?.[1] ?? '').replaceAll(
        '\t',
        () => TAB_STOP,
    ).length;
    const number = ORDERED_MARKER.exec(block.source)?.[1];
    return {
        depth: Math.floor(indent / INDENT_PER_LEVEL),
        endLine: block.endLine + offset,
        line: block.line + offset,
        number: number === undefined ? null : Number(number),
        source: block.source.replace(LIST_MARKER, '').trim(),
    };
}

function quoteParagraphs(block: MarkdownBlock, offset: number): SourceSpan[] {
    const spans: SourceSpan[] = [];
    let lines: string[] = [];
    let start = block.line;
    const close = (end: number): void => {
        if (lines.length > 0) {
            spans.push({
                endLine: end + offset,
                line: start + offset,
                source: lines.join('\n'),
            });
        }
        lines = [];
    };
    for (const [index, raw] of block.source.split('\n').entries()) {
        const content = raw.replace(QUOTE_MARK, '');
        const number = block.line + index;
        if (content.trim() === '') {
            close(number);
            start = number + 1;
        } else {
            if (lines.length === 0) start = number;
            lines.push(content);
        }
    }
    close(block.endLine);
    return spans;
}

function runOf(blocks: readonly MarkdownBlock[], index: number): number {
    const first = blocks[index];
    if (first === undefined) return 1;
    let run = 1;
    for (let next = index + 1; next < blocks.length; next += 1) {
        const candidate = blocks[next];
        const previous = blocks[next - 1];
        if (
            candidate === undefined ||
            previous === undefined ||
            !isContinuation(first, previous, candidate)
        )
            break;
        run += 1;
    }
    return run;
}

function spansOf(group: ResearchGroup): readonly { readonly line: number }[] {
    if (group.kind === GroupKind.List) return group.items;
    if (group.kind === GroupKind.Quote) return group.paragraphs;
    return group.kind === GroupKind.Table
        ? [{ line: group.line }, ...group.rows]
        : [group];
}

function tableOf(
    members: readonly MarkdownBlock[],
    offset: number,
): GroupContent {
    const [head, ...body] = members;
    const [headerLine = '', delimiterLine = ''] =
        head?.source.split('\n') ?? [];
    const last = members.at(-1);
    return {
        alignments: cellsOf(delimiterLine).map((cell) => alignmentOf(cell)),
        endLine: (last?.endLine ?? 0) + offset,
        header: cellsOf(headerLine),
        kind: GroupKind.Table,
        line: (head?.line ?? 0) + offset,
        rows: body.map((row) => ({
            cells: cellsOf(row.source),
            line: row.line + offset,
        })),
    };
}

function textOf(group: GroupContent): string {
    switch (group.kind) {
        case GroupKind.Break: {
            return '';
        }
        case GroupKind.Code:
        case GroupKind.Heading:
        case GroupKind.Paragraph: {
            return group.source;
        }
        case GroupKind.List: {
            return group.items.map((item) => item.source).join('\n');
        }
        case GroupKind.Quote: {
            return group.paragraphs
                .map((paragraph) => paragraph.source)
                .join('\n');
        }
        case GroupKind.Table: {
            return [group.header, ...group.rows.map((row) => row.cells)]
                .flat()
                .join('\n');
        }
    }
}

function unescapedRow(line: string): string {
    return ESCAPED_BAR_ROW.test(line)
        ? line.replace(/\\$/u, '').replaceAll(ESCAPED_BAR, '|')
        : line;
}
