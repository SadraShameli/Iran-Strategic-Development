import { EditorView } from '@codemirror/view';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChapterEditor } from '~/components/editor/ChapterEditor';
import { EditingProvider } from '~/components/editor/EditingProvider';

import {
    click,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
    type,
} from '../dom';
import { sampleSnapshot } from '../fixtures';
import { seededSnapshotClient, WithSnapshot } from '../seededSnapshot';
import { fakeBookServer, type SentRequest } from './fakeBookServer';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('~/components/editor/PdfPane', () => ({
    PdfPane: () => <div data-testid="pdf" />,
}));

const FILE = 'content/book/rooftops/herbs.md';
const SHA = 'a'.repeat(64);
const SAVED = '# سبزی\n\nآموزش نخست، آموزش دوم، آموزش سوم\n';
const MINE = 'ریحان به آفتاب نیاز دارد. ';
const DRAFT_KEY = `editor-draft:${FILE}`;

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

function pressInText(key: string, letter = key): void {
    press(editor().contentDOM, key, {
        ctrlKey: true,
        ...Object.fromEntries([
            ['keyCode', letter.toUpperCase().codePointAt(0)],
        ]),
    });
}

function searchInput(): HTMLInputElement | null {
    return document.body.querySelector<HTMLInputElement>(
        '[aria-label="Find in this file"]:is(input)',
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
                <EditingProvider api={api} isEnabled>
                    <ChapterEditor file={FILE} line={null} />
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
                'Your unsaved changes of this file are kept',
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
            expect(textOf(document.body)).toContain('This file does not exist');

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
            expect(byName('Restore this version')).toHaveProperty(
                'disabled',
                true,
            );
            click(byName('All versions'));
            click(byName('Saved'));
            await settle();
            click(byName('Restore this version'));
            click(
                document.body.querySelector(
                    '[data-slot="alert-dialog-action"]',
                ),
            );
            await settle(10);

            expect(
                sent.find(({ url }) => url.endsWith('/restore'))?.body,
            ).toEqual({ file: FILE, revision: '1', sha256: null });
            expect(editor().state.doc.toString()).toBe(SAVED);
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
            ).toBe('Unsaved changes, not kept as a draft');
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

    it.each([
        [375, false],
        [1280, true],
    ])('at %i pixels wide starts with the PDF: %s', async (width, hasPdf) => {
        vi.stubGlobal('matchMedia', () => ({
            addEventListener: vi.fn(),
            matches: width < 768,
            removeEventListener: vi.fn(),
        }));

        await open();

        expect(
            document.body.querySelector('[data-testid="pdf"]') !== null,
        ).toBe(hasPdf);
        if (hasPdf) {
            expect(
                document.body
                    .querySelector('[data-slot="resizable-handle"]')
                    ?.getAttribute('aria-label'),
            ).toBe('Width of the text and the PDF');
        }
    });
});
