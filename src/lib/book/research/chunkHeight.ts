import {
    GroupKind,
    type ResearchChunk,
    type ResearchGroup,
} from '~/lib/book/research/researchLayout';

export const TEXT_COLUMN_PX = 720;

const CHARACTER_PX = 6.7;
const LINE_PX = 32;
const PARAGRAPH_GAP = 16;
const ITEM_GAP = 6;
const LIST_INDENT = 28;
const TABLE_CHARACTER_PX = 5.6;
const TABLE_LINE_PX = 28;
const CELL_PADDING = 24;
const ROW_PADDING = 17;
const CODE_LINE_PX = 24;
const BREAK_PX = 65;
const HEADING_GAPS = [56, 56, 44, 36, 28] as const;
const HEADING_LINES = [36, 36, 30, 27, 24] as const;
const HEADING_CHARACTERS = [10, 10, 8.2, 7.2, 6.6] as const;
const DEEPEST_HEADING = 4;
const HARD_BREAK = /\\\n/u;

export function chunkHeight(chunk: ResearchChunk, width: number): number {
    return Math.round(
        chunk.groups.reduce((sum, group) => sum + groupHeight(group, width), 0),
    );
}

function groupHeight(group: ResearchGroup, width: number): number {
    switch (group.kind) {
        case GroupKind.Break: {
            return BREAK_PX;
        }
        case GroupKind.Code: {
            return (
                group.source.split('\n').length * CODE_LINE_PX +
                CELL_PADDING +
                PARAGRAPH_GAP
            );
        }
        case GroupKind.Heading: {
            const level = Math.min(group.level, DEEPEST_HEADING);
            return (
                (HEADING_GAPS[level] ?? 0) +
                (HEADING_LINES[level] ?? 0) *
                    linesOf(
                        group.source,
                        width,
                        HEADING_CHARACTERS[level] ?? CHARACTER_PX,
                    )
            );
        }
        case GroupKind.List: {
            return (
                PARAGRAPH_GAP +
                group.items.reduce(
                    (sum, { source }) =>
                        sum +
                        ITEM_GAP +
                        LINE_PX * linesOf(source, width - LIST_INDENT),
                    0,
                )
            );
        }
        case GroupKind.Paragraph: {
            return PARAGRAPH_GAP + LINE_PX * linesOf(group.source, width);
        }
        case GroupKind.Quote: {
            return (
                PARAGRAPH_GAP +
                group.paragraphs.reduce(
                    (sum, { source }) =>
                        sum + ITEM_GAP + LINE_PX * linesOf(source, width),
                    0,
                )
            );
        }
        case GroupKind.Table: {
            const cell = width / group.header.length - CELL_PADDING;
            return [group.header, ...group.rows.map(({ cells }) => cells)]
                .map(
                    (cells) =>
                        ROW_PADDING +
                        TABLE_LINE_PX *
                            Math.max(
                                ...cells.map((source) =>
                                    linesOf(source, cell, TABLE_CHARACTER_PX),
                                ),
                            ),
                )
                .reduce((sum, height) => sum + height, PARAGRAPH_GAP);
        }
    }
}

function linesOf(
    source: string,
    width: number,
    character: number = CHARACTER_PX,
): number {
    return source
        .split(HARD_BREAK)
        .reduce(
            (sum, line) =>
                sum + Math.max(1, Math.ceil((line.length * character) / width)),
            0,
        );
}
