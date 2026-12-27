import { EditorView } from '@codemirror/view';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

it('takes a change of the text long after it got the focus', () => {
    const view = new EditorView({ doc: 'one\ntwo', parent: document.body });
    view.focus();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000);

    for (const letter of ['a', 'b', 'c']) {
        const { head } = view.state.selection.main;
        view.dispatch({
            changes: { from: head, insert: letter },
            selection: { anchor: head + 1 },
        });
    }

    expect(view.state.doc.toString()).toBe('abcone\ntwo');
    view.destroy();
});

it('follows a selection that the reader makes', async () => {
    const view = new EditorView({ doc: 'one\ntwo', parent: document.body });
    view.focus();
    const told = vi.fn();
    document.addEventListener('selectionchange', told);
    const second = view.contentDOM.querySelectorAll('.cm-line')[1]?.firstChild;
    if (!second) throw new Error('no second line');

    document.getSelection()?.setBaseAndExtent(second, 2, second, 2);
    await vi.waitFor(() => {
        expect(view.state.selection.main.head).toBe(6);
    });

    expect(told).toHaveBeenCalledTimes(1);
    document.removeEventListener('selectionchange', told);
    view.destroy();
});
