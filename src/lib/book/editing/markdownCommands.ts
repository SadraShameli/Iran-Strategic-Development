import { HALF_SPACE } from '~/lib/book/characters';
import { EmphasisMarker, emphasisPlan } from '~/lib/book/editing/emphasis';
import { lineEnd, lineStart } from '~/lib/book/editing/textLines';
import { toAsciiDigits } from '~/lib/book/persian';

export enum MarkdownCommand {
    Bold = 'bold',
    BulletList = 'bullet-list',
    HalfSpace = 'half-space',
    Heading2 = 'heading-2',
    Heading3 = 'heading-3',
    Italic = 'italic',
    NumberedList = 'numbered-list',
    Quote = 'quote',
    Table = 'table',
}

export interface EditPlan {
    readonly edits: readonly TextEdit[];
    readonly selection: TextSelection;
}

export interface TextEdit {
    readonly from: number;
    readonly insert: string;
    readonly to: number;
}

export interface TextSelection {
    readonly from: number;
    readonly to: number;
}

interface LineBlock {
    readonly end: number;
    readonly lines: readonly string[];
    readonly start: number;
}

interface ListItem {
    readonly indent: string;
    readonly number: null | number;
    readonly text: string;
}

interface ListLevel {
    readonly count: number;
    readonly depth: number;
    readonly indent: string;
}

const HEADING = /^#{1,6}\s+/u;
const QUOTE = /^>\s?/u;
const BULLET = /^[\t ]*[-*+]\s+/u;
const NUMBERED = /^[\t ]*\d+[.)]\s+/u;
const LIST_ITEM = /^(?<indent>[\t ]*)(?:[-*+]|\d+[.)])\s+/u;
const TYPED_NUMBER = /^(?<digits>[۰-۹]+)[.)]\s+/u;
const LARGEST_FIRST_NUMBER = 99;
const NESTED_INDENT = ' '.repeat(3);
const BLOCK_START = /^(?:>\s?|[-*+]\s+|\d+[.)]\s+)+/u;
const ONLY_SPACES = /^[\t\u{A0} ]+$/u;
const SPACES_IN_WORDS =
    /(?<=[\p{L}\p{M}\p{N}])\u{200C}?[\t\u{A0} ]+\u{200C}?(?=[\p{L}\p{M}\p{N}])/gu;
const TABLE_ROW = /^\s*\|/u;
const TABLE_HEADER = 'ستون ۱';
const TABLE = `| ${TABLE_HEADER} | ستون ۲ |\n| --- | --- |\n|  |  |`;

export function applyPlan(
    text: string,
    plan: EditPlan,
): { readonly selection: TextSelection; readonly text: string } {
    const edits = plan.edits.toSorted((a, b) => b.from - a.from);
    let result = text;
    for (const edit of edits) {
        result =
            result.slice(0, edit.from) + edit.insert + result.slice(edit.to);
    }
    return { selection: plan.selection, text: result };
}

export function planCommand(
    command: MarkdownCommand,
    text: string,
    selection: TextSelection,
): EditPlan {
    switch (command) {
        case MarkdownCommand.Bold: {
            return emphasisPlan(text, selection, EmphasisMarker.Bold);
        }
        case MarkdownCommand.BulletList: {
            return linesPlan(text, selection, bulleted);
        }
        case MarkdownCommand.HalfSpace: {
            return halfSpacePlan(text, selection);
        }
        case MarkdownCommand.Heading2: {
            return headingPlan(text, selection, 2);
        }
        case MarkdownCommand.Heading3: {
            return headingPlan(text, selection, 3);
        }
        case MarkdownCommand.Italic: {
            return emphasisPlan(text, selection, EmphasisMarker.Italic);
        }
        case MarkdownCommand.NumberedList: {
            return linesPlan(text, selection, numbered);
        }
        case MarkdownCommand.Quote: {
            return linesPlan(text, selection, (lines) =>
                lines.map(
                    lines.every(
                        (line) => line.trim() === '' || QUOTE.test(line),
                    )
                        ? (line) => line.replace(QUOTE, '')
                        : (line) => (line.trim() === '' ? line : `> ${line}`),
                ),
            );
        }
        case MarkdownCommand.Table: {
            return tablePlan(text, selection);
        }
    }
}

function bulleted(lines: readonly string[]): readonly string[] {
    if (isWholeList(lines, BULLET)) return withoutMarks(lines, BULLET);
    const isCounted = isCountedByHand(lines);
    return lines.map((line) => {
        if (!canBeListed(line)) return line;
        const { indent, text } = listItem(line);
        return `${indent}- ${isCounted ? withoutNumber(text) : text}`;
    });
}

function canBeHeading(line: string): boolean {
    return line.trim() !== '' && !TABLE_ROW.test(line);
}

function canBeListed(line: string): boolean {
    return line.trim() !== '' && !HEADING.test(line) && !TABLE_ROW.test(line);
}

function halfSpacePlan(text: string, selection: TextSelection): EditPlan {
    const { from, to } = selection;
    if (from === to) {
        const isBefore = text[from - 1] === HALF_SPACE;
        const isAfter = text[from] === HALF_SPACE;
        const cursor = isBefore ? from : from + HALF_SPACE.length;
        return {
            edits:
                isBefore || isAfter ? [] : [{ from, insert: HALF_SPACE, to }],
            selection: { from: cursor, to: cursor },
        };
    }
    const selected = text.slice(from, to);
    if (ONLY_SPACES.test(selected)) {
        const cursor = from + HALF_SPACE.length;
        return {
            edits: [{ from, insert: HALF_SPACE, to }],
            selection: { from: cursor, to: cursor },
        };
    }
    const edits = [...selected.matchAll(SPACES_IN_WORDS)].map(
        ({ 0: spaces, index }) => ({
            from: from + index,
            insert: HALF_SPACE,
            to: from + index + spaces.length,
        }),
    );
    const removed = edits.reduce(
        (sum, edit) => sum + edit.to - edit.from - edit.insert.length,
        0,
    );
    return { edits, selection: { from, to: to - removed } };
}

function headingLevel(line: string): number {
    return HEADING.exec(line)?.[0].trim().length ?? 0;
}

function headingPlan(
    text: string,
    selection: TextSelection,
    level: number,
): EditPlan {
    const marker = `${'#'.repeat(level)} `;
    return linesPlan(text, selection, (lines) => {
        const changing = lines.filter(canBeHeading);
        const isSame =
            changing.length > 0 &&
            changing.every((line) => headingLevel(line) === level);
        return lines.map((line) => {
            if (!canBeHeading(line)) return line;
            const bare = line
                .trimStart()
                .replace(BLOCK_START, '')
                .replace(HEADING, '');
            return isSame ? bare : `${marker}${bare}`;
        });
    });
}

function isCountedByHand(lines: readonly string[]): boolean {
    const numbers = lines
        .filter(canBeListed)
        .map((line) => listItem(line).number);
    const first = numbers[0] ?? null;
    return (
        numbers.length > 1 &&
        first !== null &&
        first <= LARGEST_FIRST_NUMBER &&
        numbers.every((number, index) => number === first + index)
    );
}

function isWholeList(lines: readonly string[], pattern: RegExp): boolean {
    const items = lines.filter(canBeListed);
    return items.length > 0 && items.every((line) => pattern.test(line));
}

function lineBlock(text: string, selection: TextSelection): LineBlock {
    const start = lineStart(text, selection.from);
    const isAtLineStart =
        selection.to > selection.from && text[selection.to - 1] === '\n';
    const last = isAtLineStart ? selection.to - 1 : selection.to;
    const end = lineEnd(text, last);
    return { end, lines: text.slice(start, end).split('\n'), start };
}

function linesPlan(
    text: string,
    selection: TextSelection,
    transform: (lines: readonly string[]) => readonly string[],
): EditPlan {
    const block = lineBlock(text, selection);
    const insert = transform(block.lines).join('\n');
    const end = block.start + insert.length;
    return {
        edits: [{ from: block.start, insert, to: block.end }],
        selection: {
            from: selection.from === selection.to ? end : block.start,
            to: end,
        },
    };
}

function listItem(line: string): ListItem {
    const mark = LIST_ITEM.exec(line);
    const text = mark ? line.slice(mark[0].length) : line.trimStart();
    const digits = TYPED_NUMBER.exec(text)?.groups?.digits;
    return {
        indent: mark?.groups?.indent ?? '',
        number: digits === undefined ? null : Number(toAsciiDigits(digits)),
        text,
    };
}

function missingBreaks(breaks: RegExp, text: string): string {
    const present = breaks.exec(text)?.[0].length ?? 0;
    return '\n'.repeat(Math.max(0, 2 - present));
}

function numbered(lines: readonly string[]): readonly string[] {
    if (isWholeList(lines, NUMBERED)) return withoutMarks(lines, NUMBERED);
    const isCounted = isCountedByHand(lines);
    let levels: readonly ListLevel[] = [];
    return lines.map((line) => {
        if (!canBeListed(line)) {
            if (line.trim() !== '') levels = [];
            return line;
        }
        const { indent, number, text } = listItem(line);
        const outer = levels.filter(({ depth }) => depth < indent.length);
        const parent = outer.at(-1);
        const level = levels.find(({ depth }) => depth === indent.length) ?? {
            count: 0,
            depth: indent.length,
            indent: parent ? `${parent.indent}${NESTED_INDENT}` : indent,
        };
        const count = level.count + 1;
        levels = [...outer, { ...level, count }];
        const isSameNumber = isCounted || number === count;
        return `${level.indent}${String(count)}. ${isSameNumber ? withoutNumber(text) : text}`;
    });
}

function paragraphEnd(text: string, from: number): number {
    const gap = /\n[\t ]*(?:\n|$)/u.exec(text.slice(from));
    return gap === null ? text.length : from + gap.index;
}

function tablePlan(text: string, selection: TextSelection): EditPlan {
    const line = lineBlock(text, { from: selection.to, to: selection.to });
    const isEmptyLine = line.lines.join('').trim() === '';
    const from = isEmptyLine ? line.start : paragraphEnd(text, line.end);
    const to = isEmptyLine ? line.end : from;
    const lead = from === 0 ? '' : missingBreaks(/\n*$/u, text.slice(0, from));
    const tail =
        to === text.length ? '\n' : missingBreaks(/^\n*/u, text.slice(to));
    const header = from + lead.length + 2;
    return {
        edits: [{ from, insert: `${lead}${TABLE}${tail}`, to }],
        selection: { from: header, to: header + TABLE_HEADER.length },
    };
}

function withoutMarks(
    lines: readonly string[],
    mark: RegExp,
): readonly string[] {
    return lines.map((line) =>
        canBeListed(line) ? line.replace(mark, '') : line,
    );
}

function withoutNumber(text: string): string {
    return text.replace(TYPED_NUMBER, '');
}
