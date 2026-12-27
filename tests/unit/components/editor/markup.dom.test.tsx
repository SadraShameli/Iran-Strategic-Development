import { undo } from '@codemirror/commands';
import { forceParsing } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { CodeEditor } from '~/components/editor/CodeEditor';
import {
    applyCommand,
    EditorContent,
    refreshText,
    replaceText,
} from '~/components/editor/codemirror';
import { MarkdownCommand } from '~/lib/book/editing/markdownCommands';

const TEXT = String.raw`# عنوان

متن **پررنگ** و *کج* و 3 \* 4\
سطر دوم

> **نقل
> قول**

1. یک
12. دو
- سه

| ECEC | ب |
| --- | --- |
|  |  |

۱. **چهار؛\**
`;

describe('marks in the text', () => {
    let mounted: Mounted | undefined;
    let view: EditorView;

    beforeEach(() => {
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
                text={TEXT}
            />,
        );
        act(() => {
            forceParsing(view, TEXT.length, 5000);
        });
    });

    afterEach(() => {
        mounted?.unmount();
        mounted = undefined;
    });

    function lines(): HTMLElement[] {
        return [...view.contentDOM.querySelectorAll<HTMLElement>('.cm-line')];
    }

    function shown(): string[] {
        return lines().map((line) => {
            const copy = line.cloneNode(true) as HTMLElement;
            for (const mark of copy.querySelectorAll('.cm-hidden-mark')) {
                mark.remove();
            }
            for (const mark of copy.querySelectorAll<HTMLElement>(
                '.cm-list-sign',
            )) {
                mark.textContent = mark.dataset.sign ?? '';
            }
            return copy.textContent;
        });
    }

    function written(): string {
        return lines()
            .map((line) => line.textContent)
            .join('\n');
    }

    function send(type: string, data?: DataTransfer): DataTransfer {
        const clipboardData = data ?? new DataTransfer();
        act(() => {
            view.contentDOM.dispatchEvent(
                Object.assign(
                    new Event(type, { bubbles: true, cancelable: true }),
                    { clipboardData },
                ),
            );
        });
        return clipboardData;
    }

    function press(key: string): void {
        act(() => {
            view.contentDOM.dispatchEvent(
                new KeyboardEvent('keydown', {
                    bubbles: true,
                    cancelable: true,
                    key,
                }),
            );
        });
    }

    function moveTo(anchor: number): void {
        vi.spyOn(view, 'hasFocus', 'get').mockReturnValue(true);
        act(() => {
            view.dispatch({ selection: { anchor } });
        });
    }

    it('are hidden, and lists get Persian numbers', () => {
        expect(shown()).toEqual([
            'عنوان',
            '',
            'متن پررنگ و کج و 3 * 4',
            'سطر دوم',
            '',
            'نقل',
            'قول',
            '',
            '۱. یک',
            '۱۲. دو',
            '• سه',
            '',
            '| ECEC | ب |',
            '',
            '|  |  |',
            '',
            '۱. *چهار؛*',
            '',
        ]);
        expect(view.state.doc.toString()).toBe(TEXT);
    });

    it('are drawn over the real text, so the page never holds other words', () => {
        expect(written()).toBe(TEXT);
        moveTo(TEXT.indexOf('پررنگ'));
        expect(written()).toBe(TEXT);
        moveTo(TEXT.indexOf('دو'));
        expect(written()).toBe(TEXT);
    });

    it('show on the line of the cursor and nowhere else', () => {
        moveTo(TEXT.indexOf('پررنگ'));
        expect(shown()[0]).toBe('عنوان');
        expect(shown()[2]).toBe('متن **پررنگ** و *کج* و 3 \\* 4\\');

        moveTo(2);
        expect(shown()[0]).toBe('# عنوان');
        expect(shown()[2]).toBe('متن پررنگ و کج و 3 * 4');
        expect(view.state.doc.toString()).toBe(TEXT);
    });

    it('wait until the mouse is released, so the words stay under it', () => {
        vi.useFakeTimers();
        moveTo(2);
        act(() => {
            view.contentDOM.dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true }),
            );
            view.dispatch({ selection: { anchor: TEXT.indexOf('پررنگ') } });
        });
        expect(shown()[2]).toBe('متن پررنگ و کج و 3 * 4');

        act(() => {
            globalThis.dispatchEvent(new PointerEvent('pointerup'));
            vi.advanceTimersByTime(500);
        });
        expect(shown()[2]).toContain('**پررنگ**');
        vi.useRealTimers();
    });

    it('leave every place in the text open to the arrow keys', () => {
        expect(view.state.facet(EditorView.atomicRanges)).toEqual([]);
    });

    it('stay out of the way of typing, buttons, copying and undo', () => {
        const at = TEXT.indexOf('سطر دوم');
        moveTo(at);
        act(() => {
            view.dispatch({
                changes: { from: at, insert: 'تازه ' },
                userEvent: 'input.type',
            });
            view.dispatch({ selection: { anchor: at, head: at + 4 } });
            vi.spyOn(view, 'focus').mockReturnValue();
            applyCommand(view, MarkdownCommand.Bold);
        });
        expect(view.state.doc.toString()).toBe(
            TEXT.replace('سطر دوم', '**تازه** سطر دوم'),
        );

        act(() => {
            undo(view);
            undo(view);
        });
        expect(view.state.doc.toString()).toBe(TEXT);
        expect(view.state.sliceDoc(0, 9)).toBe(TEXT.slice(0, 9));
    });

    it('keep every line of a table in one direction', () => {
        expect(lines().map(({ dir }) => dir)).toEqual(lines().map(() => 'rtl'));
        act(() => {
            replaceText(view, 'English words\n\nفارسی');
        });
        expect(lines().map(({ dir }) => dir)).toEqual(['ltr', 'rtl', 'rtl']);
    });

    it('stay out of what other programs get, and come back in the editor', () => {
        act(() => {
            view.dispatch({ selection: { anchor: 0, head: TEXT.length } });
        });
        const copied = send('copy');
        expect(copied.getData('text/plain')).toBe(
            [
                'عنوان',
                '',
                'متن پررنگ و کج و 3 * 4',
                'سطر دوم',
                '',
                'نقل',
                'قول',
                '',
                '۱. یک',
                '۱۲. دو',
                '• سه',
                '',
                '| ECEC | ب |',
                '|  |  |',
                '',
                '۱. *چهار؛*',
                '',
            ].join('\n'),
        );

        act(() => {
            view.dispatch({
                changes: { from: 0, to: view.state.doc.length },
            });
        });
        send('paste', copied);
        expect(view.state.doc.toString()).toBe(TEXT);
    });

    it('go with a line that is cut without a selection', () => {
        moveTo(TEXT.indexOf('پررنگ'));
        const cut = send('cut');
        expect(cut.getData('text/plain')).toBe('متن پررنگ و کج و 3 * 4');
        expect(view.state.doc.toString()).not.toContain('پررنگ');

        moveTo(view.state.doc.toString().indexOf('سطر دوم') + 3);
        send('paste', cut);
        expect(view.state.doc.toString()).toBe(TEXT);
    });

    it('let words from other programs in as they are', () => {
        moveTo(TEXT.length);
        const data = new DataTransfer();
        data.setData('text/plain', 'از بیرون');
        send('paste', data);
        expect(view.state.doc.toString()).toBe(`${TEXT}از بیرون`);
    });

    it('end a list with Enter on an empty item', () => {
        act(() => {
            replaceText(view, '1. یک\n2. ');
            view.dispatch({ selection: { anchor: view.state.doc.length } });
        });
        press('Enter');
        expect(view.state.doc.toString()).toBe('1. یک\n');
    });

    it('leave the cursor at its words when a new title arrives', () => {
        moveTo(TEXT.indexOf('سطر دوم') + 3);
        const renamed = TEXT.replace('# عنوان', '# نام');

        act(() => {
            refreshText(view, renamed);
        });

        expect(view.state.doc.toString()).toBe(renamed);
        expect(view.state.selection.main.head).toBe(
            renamed.indexOf('سطر دوم') + 3,
        );
    });

    it('keep a version from elsewhere out of undo', () => {
        act(() => {
            view.dispatch({
                changes: { from: 0, insert: 'نوشته ' },
                userEvent: 'input.type',
            });
            refreshText(view, 'متنی از جای دیگر');
            undo(view);
        });
        expect(view.state.doc.toString()).toBe('متنی از جای دیگر');

        act(() => {
            view.dispatch({
                changes: { from: 0, insert: 'تازه ' },
                userEvent: 'input.type',
            });
            undo(view);
        });
        expect(view.state.doc.toString()).toBe('متنی از جای دیگر');
    });

    it.each([
        ['پررنگ', 'سطر'],
        ['*پررنگ', '2. دو'],
        ['قول**', 'یک\n'],
        ['. یک', '. دو'],
    ])(
        'are replaced only where the selection from %j to %j is',
        (first, last) => {
            const from = TEXT.indexOf(first);
            const to = TEXT.indexOf(last);
            act(() => {
                view.dispatch({ selection: { anchor: from, head: to } });
            });
            const event = new InputEvent('beforeinput', {
                bubbles: true,
                cancelable: true,
                data: 'ژ',
                inputType: 'insertText',
            });
            act(() => {
                view.contentDOM.dispatchEvent(event);
            });
            expect(event.defaultPrevented).toBe(true);
            expect(view.state.doc.toString()).toBe(
                `${TEXT.slice(0, from)}ژ${TEXT.slice(to)}`,
            );
        },
    );
});
