import { type Extension, Transaction } from '@codemirror/state';
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';

import type {
    TextEdit,
    TextSelection,
} from '~/lib/book/editing/markdownCommands';

import {
    hasSignFirst,
    isPutAfterSigns,
    type Swallowed,
    swallowedBy,
} from '~/lib/book/editing/swallowed';

interface PageRepair {
    readonly head: number;
    readonly start: number;
    readonly swallowed: Swallowed;
    readonly words: string;
}

const COMPOSED_INPUTS: ReadonlySet<string> = new Set([
    'deleteCompositionText',
    'insertCompositionText',
    'insertFromComposition',
]);

class CompositionGuard {
    #composed: null | TextSelection = null;
    #words: null | string = null;

    apply(
        view: EditorView,
        change: TextEdit,
        standardChange: () => Transaction,
    ): boolean {
        const composed = this.#composed;
        const words = this.#words;
        this.#words = null;
        if (composed === null || words === null) return false;

        const { state } = view;
        const edit = { change, composed, words };
        const slice = (from: number, to: number) => state.sliceDoc(from, to);
        const swallowed = swallowedBy(edit, slice);
        if (swallowed === null) {
            this.#composed = isPutAfterSigns(edit, slice) ? change : null;
            return false;
        }
        const { after, before } = swallowed;
        if (after === '' && before === '') return false;

        const standard = standardChange();
        const { anchor, head } = standard.newSelection.main;
        const start = composed.from - before.length;
        const placeOf = (position: number) =>
            position +
            (position < start ? 0 : before.length) +
            (position > start + words.length ? after.length : 0);
        if (view.compositionStarted) {
            repairPage(view, { head, start, swallowed, words });
        }
        view.dispatch({
            changes:
                state.sliceDoc(composed.from, composed.to) === words
                    ? []
                    : { ...composed, insert: words },
            scrollIntoView: true,
            selection: { anchor: placeOf(anchor), head: placeOf(head) },
            userEvent:
                standard.annotation(Transaction.userEvent) ??
                'input.type.compose',
        });
        return true;
    }

    expect({ data, inputType }: InputEvent, isComposing: boolean): void {
        if (
            COMPOSED_INPUTS.has(inputType) ||
            (inputType === 'insertText' && isComposing)
        ) {
            this.#words = data ?? '';
        } else {
            this.#composed = null;
        }
    }

    start(view: EditorView, { data }: CompositionEvent): void {
        const { from } = view.state.selection.main;
        const isRemoved = !view.compositionStarted && canRemoveSelected(view);
        if (isRemoved) removeSelected(view);
        this.#composed = isRemoved
            ? { from, to: from }
            : composedAtStart(view, data);
        this.#words = null;
    }

    update({ changes, docChanged }: ViewUpdate): void {
        if (!docChanged || this.#composed === null) return;
        const { from, to } = this.#composed;
        this.#composed = {
            from: changes.mapPos(from, -1),
            to: changes.mapPos(to, 1),
        };
    }
}

export const composition: Extension = ViewPlugin.fromClass(CompositionGuard, {
    provide: (plugin) => [
        EditorView.domEventObservers({
            beforeinput: (event, view) => {
                view.plugin(plugin)?.expect(event, view.compositionStarted);
            },
            compositionstart: (event, view) => {
                view.plugin(plugin)?.start(view, event);
            },
        }),
        EditorView.inputHandler.of(
            (view, from, to, insert, standardChange) =>
                view
                    .plugin(plugin)
                    ?.apply(view, { from, insert, to }, standardChange) ??
                false,
        ),
    ],
});

function canRemoveSelected({ state }: EditorView): boolean {
    const { empty, to } = state.selection.main;
    return (
        !state.readOnly && !empty && !hasSignFirst(state.sliceDoc(to, to + 1))
    );
}

function composedAtStart(
    view: EditorView,
    words: string,
): null | TextSelection {
    const selected = selectedOnPage(view);
    if (selected === null || selected.from !== selected.to) return selected;
    const { to } = selected;
    const from = to - words.length;
    return from >= 0 && view.state.sliceDoc(from, to) === words
        ? { from, to }
        : null;
}

function removeSelected(view: EditorView): void {
    const { from, to } = view.state.selection.main;
    view.dispatch({
        changes: { from, to },
        selection: { anchor: from },
        userEvent: 'input.type.compose.start',
    });
}

function repairPage(
    view: EditorView,
    { head, start, swallowed, words }: PageRepair,
): void {
    const selection = view.contentDOM.ownerDocument.getSelection();
    const node = selection?.focusNode;
    if (!selection || !(node instanceof Text)) return;
    const from = selection.focusOffset - (head - start);
    const to = from + words.length;
    if (from < 0 || node.data.slice(from, to) !== words) return;
    if (swallowed.after !== '') node.insertData(to, swallowed.after);
    if (swallowed.before !== '') node.insertData(from, swallowed.before);
}

function selectedOnPage(view: EditorView): null | TextSelection {
    const { contentDOM } = view;
    const selection = contentDOM.ownerDocument.getSelection();
    if (selection === null || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    if (!contentDOM.contains(range.commonAncestorContainer)) return null;
    return {
        from: view.posAtDOM(range.startContainer, range.startOffset),
        to: view.posAtDOM(range.endContainer, range.endOffset),
    };
}
