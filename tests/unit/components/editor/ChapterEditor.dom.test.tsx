import { EditorView } from '@codemirror/view';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { BookApi, type StoredFile } from '~/components/editor/BookApi';
import { ChapterEditor } from '~/components/editor/ChapterEditor';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { toast } from '~/components/ui/toast';
import { hasUnkeptWork, hasUnsavedWork } from '~/hooks/unsavedWork';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { MEMBER_HEADER } from '~/lib/book/snapshot';

import { fakeBookServer, type SentRequest } from './fakeBookServer';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('~/components/editor/PdfPane', () => ({
    PdfPane: () => <div data-testid="pdf" />,
}));

const FILE = 'content/book/rooftops/herbs.md';
const SHA = 'a'.repeat(64);
const OLDER_SHA = 'e'.repeat(64);
const SAVED = '# سبزی\n\nآموزش نخست، آموزش دوم، آموزش سوم\n';
const MINE = 'ریحان به آفتاب نیاز دارد. ';
const WARNING = {
    code: 'emoji',
    file: FILE,
    line: 3,
    message: 'emoji',
    severity: 'warning',
};
const DRAFT_KEY = `editor-draft:${FILE}`;

function bookPage(): Element | null {
    return document.body.querySelector('[data-testid="pdf"]');
}

function byName(name: string): HTMLElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLElement>('a, button, input'),
        ].find(
            (element) =>
                element.getAttribute('aria-label') === name ||
                textOf(element).startsWith(name),
        ) ?? null
    );
}

function checkedTexts(sent: readonly SentRequest[]): unknown[] {
    return sent
        .filter(({ url }) => url.endsWith('/check'))
        .map(({ body }) => (body as { text: string }).text);
}

function editor(): EditorView {
    const content = document.body.querySelector<HTMLElement>('.cm-content');
    const view = content ? EditorView.findFromDOM(content) : null;
    if (!view) throw new Error('no editor');
    return view;
}

function keepDraft(text: string): void {
    localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
            baseSha: SHA,
            savedAt: '2026-05-01T08:00:00.000Z',
            text,
        }),
    );
}

function matchCount(): string {
    return textOf(document.body.querySelector('[data-slot="match-count"]'));
}

function pressInText(key: string, letter = key): void {
    press(editor().contentDOM, key, {
        ctrlKey: true,
        ...Object.fromEntries([
            ['keyCode', letter.toUpperCase().codePointAt(0)],
        ]),
    });
}

function replacementField(): HTMLInputElement | null {
    return document.body.querySelector<HTMLInputElement>(
        '[aria-label="Replace with"]:is(input)',
    );
}

function searchInput(): HTMLInputElement | null {
    return document.body.querySelector<HTMLInputElement>(
        '[aria-label="Find in this text"]:is(input)',
    );
}

function select(anchor: number, head = anchor): void {
    act(() => {
        editor().contentDOM.blur();
        editor().dispatch({ selection: { anchor, head } });
    });
}

function selected(): string {
    const { state } = editor();
    const { from, to } = state.selection.main;
    return state.sliceDoc(from, to);
}

function selectedAt(): number {
    return editor().state.selection.main.from;
}

function typeText(text: string): void {
    act(() => {
        editor().dispatch({
            changes: { from: 0, insert: text },
            userEvent: 'input.type',
        });
    });
}

describe('ChapterEditor', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    async function open(
        respond: (request: SentRequest) => null | Response = () => null,
        file = FILE,
    ): Promise<SentRequest[]> {
        const { api, sent } = fakeBookServer((request) => {
            const special = respond(request);
            if (special) return special;
            if (request.url.endsWith('/check')) {
                return Response.json({ problems: [] });
            }
            return Response.json(
                request.method === 'GET'
                    ? { sha256: SHA, text: SAVED }
                    : { sha256: 'b'.repeat(64) },
            );
        });
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={api}>
                    <ChapterEditor file={file} line={null} />
                </EditingProvider>
            </WithSnapshot>,
        );
        await settle(10);
        return sent;
    }

    it('checks the text it opened, never an empty one', async () => {
        const sent = await open();
        expect(
            textOf(document.body.querySelector('[data-slot="word-count"]')),
        ).toBe('7 words');

        await settle(1000);

        expect(checkedTexts(sent)).toEqual([SAVED]);
    });

    describe('the book after a save', () => {
        it('is asked for at once, so that the update shows', async () => {
            const askForBook = vi.spyOn(SnapshotClient.prototype, 'reload');
            await open();
            typeText(MINE);
            expect(askForBook).not.toHaveBeenCalled();

            pressInText('s');
            await settle();

            expect(askForBook).toHaveBeenCalledOnce();
        });

        it('is asked for only when a conflict was settled, not when it came up', async () => {
            const askForBook = vi.spyOn(SnapshotClient.prototype, 'reload');
            const theirs = { sha256: OLDER_SHA, text: '# دیگری\n' };
            await open(({ body, method }) =>
                method === 'PUT' &&
                (body as { sha256: string }).sha256 !== OLDER_SHA
                    ? Response.json({ current: theirs }, { status: 409 })
                    : null,
            );
            typeText(MINE);
            pressInText('s');
            await settle();
            expect(askForBook).not.toHaveBeenCalled();

            click(byName('Keep my version'));
            await settle();

            expect(askForBook).toHaveBeenCalledOnce();
        });

        it('is left alone when the save failed', async () => {
            const askForBook = vi.spyOn(SnapshotClient.prototype, 'reload');
            await open(({ method }) =>
                method === 'PUT'
                    ? Response.json({ error: 'busy' }, { status: 503 })
                    : null,
            );
            typeText(MINE);
            pressInText('s');
            await settle();

            expect(askForBook).not.toHaveBeenCalled();
        });
    });

    describe('the keys', () => {
        it.each([
            ['b', 'b', '**متن**'],
            ['ذ', 'b', '**متن**'],
            ['i', 'i', '*متن*'],
            ['ه', 'i', '*متن*'],
        ])(
            'marks the selection with Ctrl+%s on the key %s',
            async (key, letter, marked) => {
                await open();
                typeText('متن ');
                act(() => {
                    editor().dispatch({ selection: { anchor: 0, head: 3 } });
                });
                const seen = vi.fn<(event: KeyboardEvent) => void>();
                document.addEventListener('keydown', seen, { once: true });

                pressInText(key, letter);

                expect(editor().state.doc.toString().startsWith(marked)).toBe(
                    true,
                );
                expect(seen.mock.calls[0]?.[0].defaultPrevented).toBe(true);
            },
        );

        it('leaves a text alone that is locked by a kept draft', async () => {
            keepDraft(MINE + SAVED);
            await open();

            pressInText('b');

            expect(editor().state.doc.toString()).toBe(SAVED);
        });
    });

    describe('finding in the text', () => {
        it('stays at the first match while the word is typed', async () => {
            await open();
            pressInText('f');
            const first = SAVED.indexOf('آموزش');

            for (const query of ['آ', 'آم', 'آمو', 'آموزش']) {
                type(searchInput(), query);
                expect(selected()).toBe(query);
                expect(selectedAt()).toBe(first);
            }
            press(searchInput(), 'Enter');

            expect(selectedAt()).toBeGreaterThan(first);
        });

        it('looks for the selected word when it is opened again', async () => {
            await open();
            pressInText('f');
            type(searchInput(), 'آموزش');
            press(searchInput(), 'Escape');
            const at = SAVED.indexOf('سوم');
            select(at, at + 3);

            pressInText('f');
            expect(searchInput()?.value).toBe('سوم');
            press(searchInput(), 'Enter');

            expect(selected()).toBe('سوم');
        });

        it('goes on with the last words when nothing is selected', async () => {
            await open();
            pressInText('f');
            type(searchInput(), 'آموزش');
            press(searchInput(), 'Escape');
            select(0);

            pressInText('f');
            press(searchInput(), 'Enter');

            expect(searchInput()?.value).toBe('آموزش');
            expect(selected()).toBe('آموزش');
        });
    });

    describe('when something goes wrong', () => {
        it('opens the file on another try and says that a draft exists', async () => {
            keepDraft(MINE + SAVED);
            const server = { isDown: true };
            await open(({ method }) =>
                method === 'GET' && server.isDown
                    ? Response.json({ error: 'busy' }, { status: 503 })
                    : null,
            );
            expect(textOf(document.body)).toContain(
                'Your unsaved changes to this text are kept',
            );
            server.isDown = false;

            click(byName('Try again'));
            await settle(10);

            expect(editor().state.doc.toString()).toBe(SAVED);
            click(byName('Restore'));
            expect(editor().state.doc.toString()).toBe(MINE + SAVED);
        });

        it('gives back the text of a file that was deleted', async () => {
            keepDraft(MINE);
            const sent = await open(({ method }) =>
                method === 'GET'
                    ? Response.json({ error: 'gone' }, { status: 404 })
                    : null,
            );
            expect(textOf(document.body)).toContain('This text does not exist');

            click(byName('Restore'));
            await settle();
            expect(editor().state.doc.toString()).toBe(MINE);
            pressInText('s');
            await settle();

            expect(sent.find(({ method }) => method === 'PUT')?.body).toEqual({
                file: FILE,
                sha256: null,
                text: MINE,
            });
        });

        it('brings back an old version of a file that was deleted', async () => {
            const askForBook = vi.spyOn(SnapshotClient.prototype, 'reload');
            const server: { file: null | string } = { file: null };
            const sent = await open(({ method, url }) => {
                if (url.includes('/history?')) {
                    return Response.json({
                        versions: [
                            { kind: 'removed', revision: '2' },
                            { kind: 'saved', revision: '1' },
                        ].map((version) => ({
                            ...version,
                            author: 'مینا',
                            date: '2026-05-01T08:00:00.000Z',
                        })),
                    });
                }
                if (url.includes('/diff?')) {
                    return Response.json({ after: null, before: SAVED });
                }
                if (url.endsWith('/restore')) {
                    server.file = SAVED;
                    return Response.json({ sha256: SHA });
                }
                return method === 'GET' && server.file === null
                    ? Response.json({ error: 'gone' }, { status: 404 })
                    : null;
            });

            click(byName('History'));
            await settle();
            click(byName('Removed'));
            await settle();
            expect(byName('Restore this version')).toBeNull();
            click(byName('All versions'));
            click(byName('Saved'));
            await settle();
            click(byName('Restore this version'));
            click(
                document.body.querySelector(
                    '[data-slot="alert-dialog-action"]',
                ),
            );
            await vi.waitFor(async () => {
                await settle();
                expect(document.activeElement).toBe(editor().contentDOM);
            });

            expect(
                sent.find(({ url }) => url.endsWith('/restore'))?.body,
            ).toEqual({ file: FILE, revision: '1', sha256: null });
            expect(editor().state.doc.toString()).toBe(SAVED);
            expect(askForBook).toHaveBeenCalledOnce();
        });

        it('does not ask about a deleted text again while it is being brought back', async () => {
            const server = { isGone: false };
            const sent = await open(({ method, url }) => {
                if (url.includes('/history?')) {
                    return Response.json({
                        versions: [
                            { kind: 'saved', revision: '2' },
                            { kind: 'created', revision: '1' },
                        ].map((version) => ({
                            ...version,
                            author: 'مینا',
                            date: '2026-05-01T08:00:00.000Z',
                        })),
                    });
                }
                if (url.includes('/diff?')) {
                    return Response.json({ after: null, before: SAVED });
                }
                if (url.endsWith('/restore')) {
                    server.isGone = false;
                    return Response.json({ sha256: SHA });
                }
                return method === 'GET' && server.isGone
                    ? Response.json({ error: 'gone' }, { status: 404 })
                    : null;
            });
            click(byName('History'));
            await settle();
            server.isGone = true;
            act(() => {
                globalThis.dispatchEvent(new Event('focus'));
            });
            await settle(10);
            click(byName('Created'));
            await settle();
            click(byName('Restore this version'));
            const text = Promise.withResolvers<StoredFile>();
            vi.spyOn(BookApi.prototype, 'read').mockReturnValueOnce(
                text.promise,
            );
            click(
                document.body.querySelector(
                    '[data-slot="alert-dialog-action"]',
                ),
            );
            await settle(10);
            expect(textOf(document.body)).not.toContain(
                'This text was deleted',
            );

            text.resolve({ sha256: SHA, text: SAVED });
            await settle(10);
            expect(textOf(document.body)).not.toContain(
                'This text was deleted',
            );
            typeText(MINE);
            pressInText('s');
            await settle();

            expect(
                sent.find(({ url }) => url.endsWith('/restore'))?.body,
            ).toEqual({ file: FILE, revision: '1', sha256: null });
            expect(sent.find(({ method }) => method === 'PUT')?.body).toEqual({
                file: FILE,
                sha256: SHA,
                text: MINE + SAVED,
            });
        });

        it('shows the version that came back, not the text from before it was deleted', async () => {
            const older = '# نعناع\n\nنسخه پیشین\n';
            const server: { text: null | string } = { text: SAVED };
            const sent = await open(({ method, url }) => {
                if (url.includes('/history?')) {
                    return Response.json({
                        versions: [
                            {
                                author: 'مینا',
                                date: '2026-05-01T08:00:00.000Z',
                                kind: 'removed',
                                revision: '2',
                            },
                            {
                                author: 'مینا',
                                date: '2026-04-01T08:00:00.000Z',
                                kind: 'created',
                                revision: '1',
                            },
                        ],
                    });
                }
                if (url.includes('/diff?')) {
                    return Response.json({ after: null, before: older });
                }
                if (url.endsWith('/restore')) {
                    server.text = older;
                    return Response.json({ sha256: OLDER_SHA });
                }
                if (method !== 'GET') return null;
                return server.text === null
                    ? Response.json({ error: 'gone' }, { status: 404 })
                    : Response.json({
                          sha256: server.text === older ? OLDER_SHA : SHA,
                          text: server.text,
                      });
            });
            server.text = null;
            act(() => {
                globalThis.dispatchEvent(new Event('focus'));
            });
            await settle(10);
            click(byName('Close the text'));
            await settle(20);

            click(byName('History'));
            await settle();
            click(byName('Created'));
            await settle();
            click(byName('Restore this version'));
            click(
                document.body.querySelector(
                    '[data-slot="alert-dialog-action"]',
                ),
            );
            await settle(20);
            expect(editor().state.doc.toString()).toBe(older);
            typeText(MINE);
            pressInText('s');
            await settle();

            expect(sent.find(({ method }) => method === 'PUT')?.body).toEqual({
                file: FILE,
                sha256: OLDER_SHA,
                text: MINE + older,
            });
        });

        it('says when the browser keeps no draft, before and on leaving', async () => {
            vi.stubGlobal('localStorage', {
                getItem: () => null,
                key: () => null,
                length: 0,
                removeItem: vi.fn(),
                setItem: () => {
                    throw new Error('quota exceeded');
                },
            });
            await open();

            typeText(MINE);

            expect(
                textOf(document.body.querySelector('[data-slot="save-state"]')),
            ).toBe('Not saved yet');
            expect(
                textOf(document.body.querySelector('[role="alert"]')),
            ).toContain('This browser cannot keep a draft');
            const link = document.createElement('a');
            link.href = '/book';
            document.body.append(link);
            click(link);
            expect(
                textOf(document.body.querySelector('[role="alertdialog"]')),
            ).toContain('they are lost');
        });

        it('stays with the text when Escape answers the question before leaving', async () => {
            await open();
            typeText(MINE);
            const link = document.createElement('a');
            link.href = '/book';
            document.body.append(link);
            click(link);
            const question = document.body.querySelector(
                '[role="alertdialog"]',
            );
            expect(question).not.toBeNull();

            press(question, 'Escape');
            await settle(20);

            expect(
                document.body.querySelector('[role="alertdialog"]'),
            ).toBeNull();
            expect(document.activeElement).toBe(editor().contentDOM);
            expect(editor().state.doc.toString()).toBe(MINE + SAVED);
        });

        it('explains an ended login and leads to a new one', async () => {
            await open(({ method }) =>
                method === 'PUT'
                    ? Response.json({ error: 'Sign in.' }, { status: 401 })
                    : null,
            );
            typeText(MINE);

            pressInText('s');
            await settle();

            const notice = document.body.querySelector('[role="alert"]');
            expect(textOf(notice)).toContain('Your login has ended');
            const link = notice?.querySelector('a');
            expect(link?.getAttribute('href')).toBe('/login');
            expect(link?.getAttribute('target')).toBe('_blank');
            expect(editor().state.doc.toString()).toBe(MINE + SAVED);
        });
    });

    describe('text and book page', () => {
        const room = { width: 1280 };

        beforeEach(() => {
            room.width = 1280;
            const observers = new Set<(entries: readonly []) => void>();
            vi.stubGlobal(
                'ResizeObserver',
                class {
                    readonly #update: (entries: readonly []) => void;

                    constructor(update: (entries: readonly []) => void) {
                        this.#update = update;
                    }

                    disconnect(): void {
                        observers.delete(this.#update);
                    }

                    observe(): void {
                        observers.add(this.#update);
                    }

                    unobserve(): void {
                        observers.delete(this.#update);
                    }
                },
            );
            vi.spyOn(
                HTMLElement.prototype,
                'getBoundingClientRect',
            ).mockImplementation(() => new DOMRect(0, 0, room.width, 600));
            resize = (width) => {
                room.width = width;
                act(() => {
                    for (const update of observers) update([]);
                });
            };
        });

        let resize: (width: number) => void;

        it('stand side by side when there is room for both', async () => {
            await open();

            expect(bookPage()).not.toBeNull();
            expect(byName('Book page')).toBeNull();
            expect(
                document.body
                    .querySelector('[data-slot="resizable-handle"]')
                    ?.getAttribute('aria-label'),
            ).toBe('Width of the text and the PDF');
        });

        it('take turns when one of them would be too narrow', async () => {
            room.width = 768;
            await open();
            expect(bookPage()).toBeNull();

            click(byName('Book page'));
            expect(bookPage()).not.toBeNull();
            expect(editor().dom.closest('[inert]')).not.toBeNull();

            click(byName('Text'));
            expect(bookPage()).toBeNull();
            expect(editor().dom.closest('[inert]')).toBeNull();
        });

        it('put the cursor in the text when a warning is chosen beside the page', async () => {
            room.width = 768;
            await open(({ url }) =>
                url.endsWith('/check')
                    ? Response.json({ problems: [WARNING] })
                    : null,
            );
            await settle(1000);
            click(byName('Book page'));
            click(byName('1 warning'));

            click(
                document.body.querySelector(
                    ':scope [aria-label="Check findings"] li button',
                ),
            );
            await settle();

            expect(bookPage()).toBeNull();
            expect(document.activeElement).toBe(editor().contentDOM);
            expect(selectedAt()).toBe(SAVED.indexOf('آموزش'));
        });

        it('never lose what was typed, on any width', async () => {
            await open();
            const opened = editor();
            typeText(MINE);

            resize(500);
            click(byName('Book page'));
            click(byName('Text'));
            resize(1280);
            click(byName('Book page beside the text'));
            click(byName('Book page beside the text'));

            expect(editor()).toBe(opened);
            expect(editor().state.doc.toString()).toBe(MINE + SAVED);
            click(byName('Undo'));
            expect(editor().state.doc.toString()).toBe(SAVED);
        });
    });

    describe('replacing words', () => {
        it('counts the matches and says when there are none', async () => {
            await open();
            pressInText('f');

            type(searchInput(), 'آموزش');
            expect(matchCount()).toBe('1 of 3');
            press(searchInput(), 'Enter');
            expect(matchCount()).toBe('2 of 3');
            type(searchInput(), 'نیست');

            expect(matchCount()).toBe('Nothing found');
            expect(byName('Next match')).toHaveProperty('disabled', true);
        });

        it('replaces whole words only and takes it back in one step', async () => {
            await open();
            typeText('آموزشی ');
            const before = editor().state.doc.toString();
            pressInText('f');
            type(searchInput(), 'آموزش');
            expect(matchCount()).toBe('1 of 4');

            click(byName('Find and replace'));
            expect(matchCount()).toBe('3');
            type(replacementField(), String.raw`$1 $& \n`);
            click(byName('Replace all'));

            expect(editor().state.doc.toString()).toBe(
                before.replaceAll(/آموزش(?!ی)/gu, () => String.raw`$1 $& \n`),
            );
            click(byName('Undo'));
            expect(editor().state.doc.toString()).toBe(before);
        });

        it.each([
            ['آموزش', 'آموزش‌وپرورش و آموزش‌ها'],
            ['شود', 'می‌شود'],
        ])(
            'leaves %s alone inside a word with a half-space',
            async (word, text) => {
                await open();
                typeText(`${text} ${word} `);
                pressInText('f');
                type(searchInput(), word);
                click(byName('Find and replace'));
                type(replacementField(), 'تازه');
                click(byName('Replace all'));

                expect(
                    editor().state.doc.toString().startsWith(`${text} تازه `),
                ).toBe(true);
            },
        );

        it('replaces one after the other', async () => {
            await open();
            pressInText('f');
            type(searchInput(), 'آموزش');
            click(byName('Find and replace'));
            type(replacementField(), 'یادگیری');

            click(byName('Replace'));
            click(byName('Replace'));

            expect(editor().state.doc.toString()).toContain(
                'یادگیری نخست، یادگیری دوم، آموزش سوم',
            );
        });

        it('takes the offer to undo away when the text is left', async () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            await open();
            pressInText('f');
            type(searchInput(), 'آموزش');
            click(byName('Find and replace'));
            type(replacementField(), 'یادگیری');
            click(byName('Replace all'));
            expect(dismiss).not.toHaveBeenCalled();

            view?.unmount();
            view = undefined;

            expect(dismiss).toHaveBeenCalledOnce();
        });

        it('starts without the search bar when the text is opened anew', async () => {
            await open(({ method }) =>
                method === 'PUT'
                    ? Response.json({ current: null }, { status: 409 })
                    : null,
            );
            typeText(MINE);
            pressInText('f');
            expect(searchInput()).not.toBeNull();
            pressInText('s');
            await settle();
            click(byName('Close the text'));
            await settle(20);
            expect(textOf(document.body)).toContain('This text does not exist');

            click(byName('Restore'));
            await settle();

            expect(editor().state.doc.toString()).toBe(MINE + SAVED);
            expect(searchInput()).toBeNull();
        });

        it('offers no replacing while the text is locked', async () => {
            keepDraft(MINE + SAVED);
            await open();
            pressInText('f');

            expect(byName('Find and replace')).toBeNull();
        });
    });

    it('opens the search with the key for the next match', async () => {
        await open();

        pressInText('g');

        expect(searchInput()).not.toBeNull();
        type(searchInput(), 'آموزش');
        select(0);
        pressInText('g');
        expect(selected()).toBe('آموزش');
    });

    describe('going to a line', () => {
        it('reads Persian digits and gives the focus back to the text', async () => {
            await open();
            act(() => {
                editor().contentDOM.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        altKey: true,
                        bubbles: true,
                        cancelable: true,
                        ctrlKey: true,
                        key: 'g',
                    }),
                );
            });
            const field =
                document.body.querySelector<HTMLInputElement>(
                    ':scope form input',
                );
            type(field, '۹');
            expect(byName('Go')).toHaveProperty('disabled', true);
            type(field, '۳');
            act(() => {
                field?.form?.requestSubmit();
            });

            expect(selectedAt()).toBe(SAVED.indexOf('آموزش'));
            expect(document.body.querySelector('form')).toBeNull();
            expect(document.activeElement).toBe(editor().contentDOM);
        });
    });

    it('puts the cursor back in the text after restoring kept changes', async () => {
        keepDraft(MINE + SAVED);
        await open();

        click(byName('Restore'));

        expect(document.activeElement).toBe(editor().contentDOM);
    });

    it('puts the cursor back in the text after the saved version is chosen', async () => {
        await open(({ method }) =>
            method === 'PUT'
                ? Response.json(
                      { current: { sha256: 'c'.repeat(64), text: 'دیگر' } },
                      { status: 409 },
                  )
                : null,
        );
        typeText(MINE);
        pressInText('s');
        await settle();

        click(byName('Use the saved version'));
        await settle(20);

        expect(editor().state.doc.toString()).toBe('دیگر');
        expect(document.activeElement).toBe(editor().contentDOM);
    });

    describe('when another member logs in', () => {
        const page = { member: 'mina' };
        let client: SnapshotClient;

        afterEach(() => {
            client.stop();
        });

        async function openAsMina(
            respond: (request: SentRequest) => null | Response = () => null,
        ): Promise<void> {
            page.member = 'mina';
            client = new SnapshotClient({
                buildingIntervalMs: 3_600_000,
                fetch: () =>
                    Promise.resolve(
                        Response.json(sampleSnapshot(), {
                            headers: { [MEMBER_HEADER]: page.member },
                        }),
                    ),
                idleIntervalMs: 3_600_000,
                url: '/api/book/snapshot',
                visibility: { isHidden: () => false, onChange: () => vi.fn() },
            });
            client.start();
            const { api } = fakeBookServer(
                (request) =>
                    respond(request) ??
                    Response.json(
                        request.url.endsWith('/check')
                            ? { problems: [] }
                            : { sha256: SHA, text: SAVED },
                    ),
            );
            view = mount(
                <WithSnapshot client={client}>
                    <EditingProvider api={api} memberId="mina">
                        <ChapterEditor file={FILE} line={null} />
                    </EditingProvider>
                </WithSnapshot>,
            );
            await settle(10);
        }

        function isLeavingHeldBack(): boolean {
            const leaving = new Event('beforeunload', { cancelable: true });
            globalThis.dispatchEvent(leaving);
            return leaving.defaultPrevented;
        }

        async function logIn(member: string): Promise<void> {
            page.member = member;
            await act(() => client.refresh());
        }

        it('keeps the unsaved text as the draft of its writer and lets nobody else change it', async () => {
            await openAsMina();
            typeText(MINE);

            await logIn('omid');

            expect(editor().state.doc.toString()).toBe(MINE + SAVED);
            expect(editor().state.readOnly).toBe(true);
            expect(isLeavingHeldBack()).toBe(false);
            expect(hasUnsavedWork()).toBe(true);
            expect(hasUnkeptWork()).toBe(false);
            await logIn('mina');
            expect(editor().state.readOnly).toBe(false);
            expect(isLeavingHeldBack()).toBe(true);
        });

        it('asks nobody else to choose between two versions', async () => {
            await openAsMina(({ method }) =>
                method === 'PUT'
                    ? Response.json(
                          { current: { sha256: OLDER_SHA, text: 'دیگر' } },
                          { status: 409 },
                      )
                    : null,
            );
            typeText(MINE);
            pressInText('s');
            await settle();
            expect(byName('Use the saved version')).not.toBeNull();

            await logIn('omid');
            await settle(20);

            expect(byName('Use the saved version')).toBeNull();
            expect(editor().state.doc.toString()).toBe(MINE + SAVED);
        });

        it('lets nobody else discard a draft that is still on offer', async () => {
            const key = `${DRAFT_KEY}#tab`;
            const kept = JSON.stringify({
                baseSha: SHA,
                member: 'mina',
                savedAt: '2026-05-01T08:00:00.000Z',
                text: MINE,
            });
            localStorage.setItem(key, kept);
            await openAsMina();
            expect(byName('Discard')).not.toBeNull();

            await logIn('omid');

            expect(byName('Restore')).toBeNull();
            expect(byName('Discard')).toBeNull();
            expect(localStorage.getItem(key)).toBe(kept);
        });

        it('says that a draft of another is kept, without showing it', async () => {
            localStorage.setItem(
                `${DRAFT_KEY}#tab`,
                JSON.stringify({
                    baseSha: SHA,
                    member: 'omid',
                    savedAt: '2026-05-01T08:00:00.000Z',
                    text: MINE,
                }),
            );

            await openAsMina();

            expect(textOf(document.body)).toContain(
                'Another member has unsaved changes to this text',
            );
            expect(byName('Restore')).toBeNull();
            expect(editor().state.readOnly).toBe(false);
        });
    });

    describe('the order of the book', () => {
        it('is plain text without formatting, with one line that explains it', async () => {
            await open(() => null, MANIFEST_FILE);

            pressInText('b');

            expect(editor().state.doc.toString()).toBe(SAVED);
            expect(byName('Bold')).toBeNull();
            expect(textOf(document.body)).toContain(
                'This list decides which chapters are in the book',
            );
            expect(
                document.body
                    .querySelector('[data-slot="code-editor"]')
                    ?.getAttribute('dir'),
            ).toBe('ltr');
        });
    });
});
