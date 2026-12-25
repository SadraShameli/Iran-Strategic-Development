import { type EditorState, type Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { shownText } from '~/components/editor/shownText';

enum OwnFormat {
    Line = 'application/x-book-line',
    Text = 'application/x-book-text',
}

export function clipboard(): Extension {
    let arriving = '';
    return [
        EditorView.clipboardInputFilter.of((text) => {
            const own = arriving;
            arriving = '';
            return own === '' ? text : own;
        }),
        EditorView.clipboardOutputFilter.of((_, state) => {
            const { from, to } = state.selection.main;
            return textForOthers(state, from, to);
        }),
        EditorView.domEventHandlers({
            copy: ({ clipboardData }, view) => {
                if (clipboardData === null) return false;
                copy(view, clipboardData);
                return true;
            },
            cut: ({ clipboardData }, view) => {
                if (clipboardData === null) return false;
                copy(view, clipboardData);
                if (!view.state.readOnly) cut(view);
                return true;
            },
            dragstart: (event, view) => {
                const { from, to } = view.state.selection.main;
                event.dataTransfer?.setData(
                    OwnFormat.Text,
                    view.state.sliceDoc(from, to),
                );
            },
            drop: (event) => {
                arriving = event.dataTransfer?.getData(OwnFormat.Text) ?? '';
            },
            paste: ({ clipboardData }, view) => {
                const { readOnly, selection } = view.state;
                const line = clipboardData?.getData(OwnFormat.Line) ?? '';
                if (!readOnly && line !== '' && selection.main.empty) {
                    pasteLine(view, line);
                    return true;
                }
                arriving = clipboardData?.getData(OwnFormat.Text) ?? '';
                return false;
            },
        }),
    ];
}

function copy({ state }: EditorView, data: DataTransfer): void {
    const { empty, from, head, to } = state.selection.main;
    const copied = empty ? state.doc.lineAt(head) : { from, to };
    const text = state.sliceDoc(copied.from, copied.to);
    data.setData('text/plain', textForOthers(state, copied.from, copied.to));
    data.setData(OwnFormat.Text, text);
    if (empty) data.setData(OwnFormat.Line, `${text}\n`);
}

function cut(view: EditorView): void {
    const { doc, selection } = view.state;
    const { empty, from, head, to } = selection.main;
    const line = doc.lineAt(head);
    view.dispatch({
        changes: empty
            ? { from: line.from, to: Math.min(doc.length, line.to + 1) }
            : { from, to },
        scrollIntoView: true,
        userEvent: 'delete.cut',
    });
}

function pasteLine(view: EditorView, line: string): void {
    const { doc, selection } = view.state;
    const { head } = selection.main;
    view.dispatch({
        changes: { from: doc.lineAt(head).from, insert: line },
        scrollIntoView: true,
        selection: { anchor: head + line.length },
        userEvent: 'input.paste',
    });
}

function textForOthers(state: EditorState, from: number, to: number): string {
    const shown = shownText(state, from, to);
    return shown === '' ? state.sliceDoc(from, to) : shown;
}
