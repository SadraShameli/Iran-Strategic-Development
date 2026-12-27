import { undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { CodeEditor } from '~/components/editor/CodeEditor';
import { EditorContent } from '~/components/editor/codemirror';
import { HALF_SPACE } from '~/lib/book/characters';

const TEXT = `می${HALF_SPACE}رود`;

describe('words from an input method', () => {
    let mounted: Mounted | undefined;
    let view: EditorView;

    afterEach(() => {
        mounted?.unmount();
        mounted = undefined;
    });

    function open(text: string): void {
        mounted = mount(
            <CodeEditor
                content={EditorContent.Chapter}
                initialLine={null}
                onChange={vi.fn()}
                onCursor={vi.fn()}
                onGoToLine={vi.fn()}
                onMatches={vi.fn()}
                onReady={(ready) => {
                    if (ready) view = ready;
                }}
                onSave={vi.fn()}
                onSearch={vi.fn()}
                onSearchClose={vi.fn()}
                text={text}
            />,
        );
    }

    function line(): Element {
        const element = view.contentDOM.querySelector('.cm-line');
        if (!element) throw new Error('no line in the editor');
        return element;
    }

    function words(): Text {
        const { firstChild } = line();
        if (firstChild instanceof Text) return firstChild;
        if (line().textContent !== '') throw new TypeError('no words in line');
        const empty = new Text();
        line().replaceChildren(empty);
        return empty;
    }

    function startComposing(from: number, to = from, data = ''): void {
        act(() => {
            view.dispatch({ selection: { anchor: from, head: to } });
            document
                .getSelection()
                ?.setBaseAndExtent(words(), from, words(), to);
            view.contentDOM.dispatchEvent(
                Object.assign(
                    new Event('compositionstart', { bubbles: true }),
                    { data },
                ),
            );
        });
    }

    function browserWrites(
        page: string,
        cursor: number,
        data: string,
        inputType = 'insertCompositionText',
    ): void {
        act(() => {
            view.contentDOM.dispatchEvent(
                new InputEvent('beforeinput', {
                    bubbles: true,
                    data,
                    inputType,
                    isComposing: true,
                }),
            );
            const node = words();
            node.data = page;
            document.getSelection()?.collapse(node, cursor);

            const change = changeBetween(view.state.doc.toString(), page);
            const standardChange = () =>
                view.state.update({
                    changes: change,
                    selection: { anchor: cursor },
                    userEvent: 'input.type.compose',
                });
            const isHandled = view.state
                .facet(EditorView.inputHandler)
                .some((handle) =>
                    handle(
                        view,
                        change.from,
                        change.to,
                        change.insert,
                        standardChange,
                    ),
                );
            if (!isHandled) view.dispatch(standardChange());
        });
    }

    function expectText(text: string, cursor: number): void {
        expect(view.state.doc.toString()).toBe(text);
        expect(line().textContent).toBe(text);
        expect(view.state.selection.main.head).toBe(cursor);
    }

    it('keep the half-space after the cursor, in every step', () => {
        open(TEXT);
        startComposing(2);
        browserWrites('میشرود', 3, 'ش');
        expectText(`میش${HALF_SPACE}رود`, 3);
        browserWrites('میشبرود', 4, 'شب');
        expectText(`میشب${HALF_SPACE}رود`, 4);
        browserWrites('میشبرود', 4, 'شب');
        expectText(`میشب${HALF_SPACE}رود`, 4);
        browserWrites('میشرود', 3, 'ش');
        expectText(`میش${HALF_SPACE}رود`, 3);

        act(() => {
            undo(view);
        });
        expect(view.state.doc.toString()).toBe(TEXT);
    });

    it('keep the half-space when the browser writes after it', () => {
        open(TEXT);
        startComposing(2);
        browserWrites(`می${HALF_SPACE}سرود`, 4, 'س');
        expectText(`می${HALF_SPACE}سرود`, 4);
        browserWrites('میسلرود', 4, 'سل');
        expectText(`می${HALF_SPACE}سلرود`, 5);
        browserWrites('میسلارود', 5, 'سلا');
        expectText(`می${HALF_SPACE}سلارود`, 6);
    });

    it('replace a selection before the first letter arrives', () => {
        open(TEXT);
        startComposing(1, 4);
        expectText('مود', 1);
        browserWrites('مسود', 2, 'س');
        browserWrites('مسلود', 3, 'سل');
        expectText('مسلود', 3);

        act(() => {
            undo(view);
        });
        expect(view.state.doc.toString()).toBe(TEXT);
    });

    it('wait for the first letter when a half-space follows the selection', () => {
        open(TEXT);
        startComposing(0, 2);
        expectText(TEXT, 2);
        browserWrites('سرود', 1, 'س');
        expectText(`س${HALF_SPACE}رود`, 1);
    });

    it('put the lost sign back in the same piece of the page', () => {
        open(TEXT);
        startComposing(2);
        const node = words();
        browserWrites('میشرود', 3, 'ش');
        expect(node.data).toBe(`میش${HALF_SPACE}رود`);
    });

    it('keep the letter before a composed half-space', () => {
        open('میرود');
        startComposing(2);
        browserWrites(`م${HALF_SPACE}رود`, 2, HALF_SPACE);
        expectText(TEXT, 3);
    });

    it('keep the half-space after the selection they replace', () => {
        open(TEXT);
        startComposing(0, 2);
        browserWrites('نرود', 1, 'ن');
        expectText(`ن${HALF_SPACE}رود`, 1);
    });

    it('may drop a half-space inside the words that are composed', () => {
        open(TEXT);
        startComposing(0, TEXT.length);
        browserWrites('میرود', 5, 'میرود');
        expectText('میرود', 5);
    });

    it.each([
        ['at its end', 3],
        ['in its middle', 2],
    ])('replace a tapped word as a whole, with the cursor %s', (_, cursor) => {
        open('باغ سبز');
        startComposing(cursor);
        browserWrites('خانه سبز', 4, 'خانه');
        expectText('خانه سبز', 4);
    });

    it('keep the half-space after a word that is taken up again', () => {
        open(TEXT);
        startComposing(2, 2, 'می');
        browserWrites('میخرود', 3, 'میخ');
        expectText(`میخ${HALF_SPACE}رود`, 3);
    });

    it('do not bring back what the writer deletes', () => {
        open(TEXT);
        startComposing(3);
        browserWrites(`می${HALF_SPACE}بررود`, 5, 'بر');
        browserWrites('میبررود', 4, '', 'deleteContentBackward');
        expectText('میبررود', 4);
    });
});

function changeBetween(
    before: string,
    after: string,
): { from: number; insert: string; to: number } {
    const shortest = Math.min(before.length, after.length);
    let from = 0;
    while (from < shortest && before[from] === after[from]) from += 1;
    let end = 0;
    while (end < shortest - from && before.at(-1 - end) === after.at(-1 - end))
        end += 1;
    return {
        from,
        insert: after.slice(from, after.length - end),
        to: before.length - end,
    };
}
