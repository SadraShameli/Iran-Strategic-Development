import type { EditorState } from '@codemirror/state';

import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';

import { toPersianDigits } from '~/lib/book/persian';

export enum MarkKind {
    Hidden = 'hidden',
    Rule = 'rule',
    Sign = 'sign',
}

export interface TextMark {
    readonly from: number;
    readonly kind: MarkKind;
    readonly shown: string;
    readonly to: number;
}

type SyntaxNode = Parameters<
    Parameters<ReturnType<typeof syntaxTree>['iterate']>[0]['enter']
>[0];

const BULLET = '•';
const LIST_NUMBER = /^\d+/u;
const SPACES_AFTER = /^[\t ]*/u;
const SPACES_BEFORE = /[\t ]*$/u;
const PARSE_TIMEOUT_MS = 500;

export function markOf(
    state: EditorState,
    { from, name, node, to }: SyntaxNode,
): null | TextMark {
    switch (name) {
        case 'EmphasisMark':
        case 'StrikethroughMark': {
            return hidden(from, to);
        }
        case 'Escape': {
            return hidden(from, from + 1);
        }
        case 'HardBreak': {
            return state.sliceDoc(from, from + 1) === '\\'
                ? hidden(from, from + 1)
                : null;
        }
        case 'HeaderMark': {
            return headingMark(state, from, to);
        }
        case 'ListMark': {
            return spacesAfter(state, to) === 0
                ? null
                : listSign(state.sliceDoc(from, to), from);
        }
        case 'QuoteMark': {
            return hidden(from, to + Math.min(1, spacesAfter(state, to)));
        }
        case 'TableDelimiter': {
            return node.parent?.name === 'Table'
                ? { from, kind: MarkKind.Rule, shown: '', to }
                : null;
        }
        default: {
            return null;
        }
    }
}

export function shownText(
    state: EditorState,
    from: number,
    to: number,
): string {
    const tree =
        ensureSyntaxTree(state, to, PARSE_TIMEOUT_MS) ?? syntaxTree(state);
    let shown = '';
    let end = from;
    tree.iterate({
        enter: (node) => {
            const mark = markOf(state, node);
            if (mark === null || mark.to <= end || mark.from >= to) return;
            shown += state.sliceDoc(end, Math.max(end, mark.from)) + mark.shown;
            end = mark.kind === MarkKind.Rule ? mark.to + 1 : mark.to;
        },
        from,
        to,
    });
    return shown + state.sliceDoc(Math.min(end, to), to);
}

function headingMark(state: EditorState, from: number, to: number): TextMark {
    const line = state.doc.lineAt(from);
    const before = line.text.slice(0, from - line.from);
    return before.trim() === ''
        ? hidden(from, to + spacesAfter(state, to))
        : hidden(from - (SPACES_BEFORE.exec(before)?.[0].length ?? 0), to);
}

function hidden(from: number, to: number): TextMark {
    return { from, kind: MarkKind.Hidden, shown: '', to };
}

function listSign(mark: string, from: number): TextMark {
    const number = LIST_NUMBER.exec(mark)?.[0];
    return {
        from,
        kind: MarkKind.Sign,
        shown: number === undefined ? BULLET : toPersianDigits(number),
        to: from + (number ?? mark).length,
    };
}

function spacesAfter(state: EditorState, position: number): number {
    const { to } = state.doc.lineAt(position);
    return SPACES_AFTER.exec(state.sliceDoc(position, to))?.[0].length ?? 0;
}
