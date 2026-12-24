import { HALF_SPACE } from '~/lib/book/characters';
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

const HEADING = /^#{1,6}\s+/u;
const QUOTE = /^>\s?/u;
const BULLET = /^[-*+]\s+/u;
const NUMBERED = /^\d+[.)]\s+/u;
const ANY_LIST = /^(?:[-*+]|\d+[.)])\s+/u;
const TABLE_HEADER = 'ستون ۱';
const TABLE = `| ${TABLE_HEADER} | ستون ۲ |\n| --- | --- |\n|  |  |\n`;
const BOLD = '**';
const ITALIC = '*';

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
            return wrapPlan(text, selection, BOLD);
        }
        case MarkdownCommand.BulletList: {
            return linesPlan(text, selection, (lines) =>
                lines.map(
                    lines.every(blankOr(BULLET))
                        ? (line) => line.replace(BULLET, '')
                        : (line) =>
                              line.trim() === ''
                                  ? line
                                  : `- ${line.replace(ANY_LIST, '')}`,
                ),
            );
        }
        case MarkdownCommand.HalfSpace: {
            const cursor = selection.from + HALF_SPACE.length;
            return {
                edits: [{ ...selection, insert: HALF_SPACE }],
                selection: { from: cursor, to: cursor },
            };
        }
        case MarkdownCommand.Heading2: {
            return headingPlan(text, selection, 2);
        }
        case MarkdownCommand.Heading3: {
            return headingPlan(text, selection, 3);
        }
        case MarkdownCommand.Italic: {
            return wrapPlan(text, selection, ITALIC);
        }
        case MarkdownCommand.NumberedList: {
            return linesPlan(text, selection, numbered);
        }
        case MarkdownCommand.Quote: {
            return linesPlan(text, selection, (lines) =>
                lines.map(
                    lines.every(blankOr(QUOTE))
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

function blankOr(pattern: RegExp): (line: string) => boolean {
    return (line) => line.trim() === '' || pattern.test(line);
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
        const isSame = lines.every(
            (line) => line.trim() === '' || headingLevel(line) === level,
        );
        return lines.map((line) => {
            if (line.trim() === '') return line;
            const bare = line.replace(HEADING, '');
            return isSame ? bare : `${marker}${bare}`;
        });
    });
}

function lineBlock(text: string, selection: TextSelection): LineBlock {
    const start = text.lastIndexOf('\n', selection.from - 1) + 1;
    const isAtLineStart =
        selection.to > selection.from && text[selection.to - 1] === '\n';
    const last = isAtLineStart ? selection.to - 1 : selection.to;
    const lineEnd = text.indexOf('\n', last);
    const end = lineEnd === -1 ? text.length : lineEnd;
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

function numbered(lines: readonly string[]): readonly string[] {
    if (lines.every(blankOr(NUMBERED))) {
        return lines.map((line) => line.replace(NUMBERED, ''));
    }
    let next = 0;
    return lines.map((line) => {
        if (line.trim() === '') return line;
        next += 1;
        return `${String(next)}. ${line.replace(ANY_LIST, '')}`;
    });
}

function tablePlan(text: string, selection: TextSelection): EditPlan {
    const block = lineBlock(text, { from: selection.to, to: selection.to });
    const isEmptyLine = block.lines.join('').trim() === '';
    const lead = isEmptyLine ? '' : '\n\n';
    const at = isEmptyLine ? block.start : block.end;
    const header = at + lead.length + 2;
    return {
        edits: [{ from: at, insert: `${lead}${TABLE}`, to: at }],
        selection: { from: header, to: header + TABLE_HEADER.length },
    };
}

function wrapPlan(
    text: string,
    selection: TextSelection,
    marker: string,
): EditPlan {
    const { from, to } = selection;
    const size = marker.length;
    const isWrapped =
        text.slice(from - size, from) === marker &&
        text.slice(to, to + size) === marker &&
        (marker !== ITALIC ||
            (text[from - size - 1] !== ITALIC && text[to + size] !== ITALIC));
    if (isWrapped && to > from) {
        return {
            edits: [
                { from: from - size, insert: '', to: from },
                { from: to, insert: '', to: to + size },
            ],
            selection: { from: from - size, to: to - size },
        };
    }
    return {
        edits: [
            { from, insert: marker, to: from },
            { from: to, insert: marker, to },
        ],
        selection: { from: from + size, to: to + size },
    };
}
