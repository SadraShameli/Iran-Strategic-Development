import type { SnippetSegment, TextRange } from '~/lib/book/search/snippets';

import {
    InlineKind,
    type InlineToken,
    inlineTokens,
    pictureName,
} from '~/lib/book/research/researchInline';
import {
    type GroupContent,
    GroupKind,
} from '~/lib/book/research/researchLayout';
import { snippetSegments } from '~/lib/book/search/snippets';

export interface ShownLine {
    readonly anchor: number;
    readonly line: number;
    readonly text: string;
}

interface Cells {
    readonly line: number;
    readonly sources: readonly string[];
}

type Leaf = string | typeof LINE_BREAK;

const TEXT_SEAM = '\u{E000}';
const CELL_SEAM = '\u{E001}';
const SEAMS = /(?<=[\u{E000}\u{E001}])|(?=[\u{E000}\u{E001}])/u;
const CELL_GAP = ' · ';
const NEWLINE = '\n';
const LINE_BREAK = Symbol('line break');

export function shownLines(group: GroupContent): readonly ShownLine[] {
    switch (group.kind) {
        case GroupKind.Break: {
            return [];
        }
        case GroupKind.Code: {
            return group.source.split(NEWLINE).map((text, index) => ({
                anchor: group.line,
                line: group.line + 1 + index,
                text,
            }));
        }
        case GroupKind.Heading:
        case GroupKind.Paragraph: {
            return linesOf(group);
        }
        case GroupKind.List: {
            return group.items.flatMap(linesOf);
        }
        case GroupKind.Quote: {
            return group.paragraphs.flatMap(linesOf);
        }
        case GroupKind.Table: {
            return [
                { line: group.line, sources: group.header },
                ...group.rows.map(({ cells, line }) => ({
                    line,
                    sources: cells,
                })),
            ].map(rowOf);
        }
    }
}

export function snippetOf(
    text: string,
    ranges: readonly TextRange[],
): SnippetSegment[] {
    const removed: { readonly at: number; readonly by: number }[] = [];
    let at = 0;
    let shown = '';
    for (const part of text.split(SEAMS)) {
        at += part.length;
        if (part === TEXT_SEAM || part === CELL_SEAM) {
            const gap = part === CELL_SEAM ? CELL_GAP : '';
            shown += gap;
            removed.push({ at, by: part.length - gap.length });
        } else {
            shown += part;
        }
    }
    const moved = (index: number): number =>
        removed.reduce(
            (sum, seam) => (seam.at <= index ? sum - seam.by : sum),
            index,
        );
    return snippetSegments(
        shown,
        ranges.map(({ end, start }) => ({
            end: moved(end),
            start: moved(start),
        })),
    );
}

function leavesOf(tokens: readonly InlineToken[]): Leaf[] {
    return tokens.flatMap((token): Leaf | Leaf[] => {
        switch (token.kind) {
            case InlineKind.Break: {
                return LINE_BREAK;
            }
            case InlineKind.Code:
            case InlineKind.Text: {
                return token.text;
            }
            case InlineKind.Emphasis:
            case InlineKind.Link:
            case InlineKind.Strike:
            case InlineKind.Strong: {
                return leavesOf(token.children);
            }
            case InlineKind.Image: {
                return pictureName(token.alt) ?? '';
            }
        }
    });
}

function linesOf({
    line: anchor,
    source,
}: Readonly<{ line: number; source: string }>): ShownLine[] {
    const lines: ShownLine[] = [];
    let line = anchor;
    let texts: string[] = [];
    const close = (): void => {
        const text = texts.join(TEXT_SEAM);
        lines.push({ anchor, line, text });
        line += text.split(NEWLINE).length;
        texts = [];
    };
    const leaves = leavesOf(inlineTokens(source));
    for (const leaf of leaves) {
        if (leaf === LINE_BREAK) close();
        else texts.push(leaf);
    }
    close();
    return lines;
}

function rowOf({ line, sources }: Cells): ShownLine {
    const cells = sources
        .map((source) =>
            leavesOf(inlineTokens(source))
                .filter((leaf) => leaf !== LINE_BREAK)
                .join(TEXT_SEAM),
        )
        .filter((text) => text !== '');
    return { anchor: line, line, text: cells.join(CELL_SEAM) };
}
