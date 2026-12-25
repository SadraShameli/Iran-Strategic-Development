import {
    cursorLineBoundaryBackward,
    cursorLineBoundaryForward,
    cursorLineBoundaryLeft,
    cursorLineBoundaryRight,
    cursorLineStart,
    selectLineBoundaryBackward,
    selectLineBoundaryForward,
    selectLineBoundaryLeft,
    selectLineBoundaryRight,
    selectLineStart,
} from '@codemirror/commands';
import { EditorSelection } from '@codemirror/state';
import {
    type Command,
    Direction,
    type EditorView,
    type KeyBinding,
} from '@codemirror/view';

import { marksLength } from '~/lib/book/editing/textLines';

interface EdgeMove {
    readonly cursor: Command;
    readonly isForward: (view: EditorView) => boolean;
    readonly select: Command;
}

const isBackward = () => false;

export const lineEdgeKeys: readonly KeyBinding[] = [
    {
        key: 'Home',
        ...edgeCommands({
            cursor: cursorLineBoundaryBackward,
            isForward: isBackward,
            select: selectLineBoundaryBackward,
        }),
    },
    {
        key: 'End',
        ...edgeCommands({
            cursor: cursorLineBoundaryForward,
            isForward: () => true,
            select: selectLineBoundaryForward,
        }),
    },
    {
        mac: 'Cmd-ArrowLeft',
        ...edgeCommands({
            cursor: cursorLineBoundaryLeft,
            isForward: (view) => !isLeftToRight(view),
            select: selectLineBoundaryLeft,
        }),
    },
    {
        mac: 'Cmd-ArrowRight',
        ...edgeCommands({
            cursor: cursorLineBoundaryRight,
            isForward: isLeftToRight,
            select: selectLineBoundaryRight,
        }),
    },
    {
        mac: 'Ctrl-a',
        ...edgeCommands({
            cursor: cursorLineStart,
            isForward: isBackward,
            select: selectLineStart,
        }),
    },
];

function edgeAfter(
    view: EditorView,
    before: number,
    isForward: boolean,
): null | number {
    const { assoc, head } = view.state.selection.main;
    const line = view.state.doc.lineAt(head);
    const edge = isForward ? line.to : line.from;
    const row = view.coordsAtPos(head, assoc || (isForward ? -1 : 1));
    const edgeRow = view.coordsAtPos(edge, isForward ? -1 : 1);
    if (
        row === null ||
        edgeRow === null ||
        row.top >= edgeRow.bottom ||
        edgeRow.top >= row.bottom
    )
        return null;
    if (isForward) return edge;
    const words = line.from + marksLength(line.text);
    return before > words ? words : edge;
}

function edgeCommands({
    cursor,
    isForward,
    select,
}: EdgeMove): Pick<KeyBinding, 'preventDefault' | 'run' | 'shift'> {
    const withEdge =
        (move: Command, isExtending: boolean): Command =>
        (view) => {
            const { head: before } = view.state.selection.main;
            const isGoingForward = isForward(view);
            move(view);
            const { anchor, head } = view.state.selection.main;
            const edge = edgeAfter(view, before, isGoingForward);
            if (edge !== null && edge !== head) {
                view.dispatch({
                    scrollIntoView: true,
                    selection: isExtending
                        ? EditorSelection.range(anchor, edge)
                        : EditorSelection.cursor(edge),
                    userEvent: 'select',
                });
            }
            return true;
        };
    return {
        preventDefault: true,
        run: withEdge(cursor, false),
        shift: withEdge(select, true),
    };
}

function isLeftToRight(view: EditorView): boolean {
    const { head } = view.state.selection.main;
    return view.textDirectionAt(head) === Direction.LTR;
}
