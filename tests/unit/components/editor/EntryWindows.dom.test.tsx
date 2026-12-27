import { act, type ReactElement } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';
import {
    MANIFEST_SHA,
    sampleSnapshot,
    translatedSnapshot,
} from '~tests/unit/components/fixtures';
import {
    controlledSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import type { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { useSnapshot } from '~/hooks/useSnapshot';
import {
    bookLeaves,
    bookStructure,
    leafEntry,
} from '~/lib/book/editing/bookStructure';
import { manifestChanged } from '~/lib/book/editing/editRefusals';
import { EntryKind } from '~/lib/book/snapshot';
import { ownTitle } from '~/lib/book/translations';
import { withoutDirectionMarks } from '~/lib/i18n/bidi';

import {
    fakeBookServer,
    NEXT_MANIFEST_SHA,
    type SentRequest,
} from './fakeBookServer';

const push = vi.hoisted(() => vi.fn());
const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('sonner', () => ({ toast: toasts }));

const VISION = 'پشت‌بام سبز شهر';
const VISION_FILE = 'content/book/part-2/vision.md';
const RETITLED = {
    after: '2'.repeat(64),
    before: '1'.repeat(64),
    file: VISION_FILE,
};
const NEWEST = 'f'.repeat(64);

type Marked = ReactElement<{ readonly text: string }>;

interface UndoOptions {
    readonly action?: { readonly label: string; readonly onClick: () => void };
    readonly description?: Marked;
}

async function add(title: string): Promise<void> {
    click(button('Add'));
    await settle();
    type(fields()[0] ?? null, title);
}

function button(name: string): HTMLButtonElement | null {
    return (
        [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(
            (candidate) => textOf(candidate) === name,
        ) ?? null
    );
}

async function choose(name: string): Promise<void> {
    press(document.querySelector('[aria-label="actions"]'), 'Enter');
    await settle();
    click(roleNamed('menuitem', name));
    await settle();
}

function dialog(): Element | null {
    return document.body.querySelector('[role="dialog"]');
}

function fields(): HTMLInputElement[] {
    return [
        ...document.body.querySelectorAll<HTMLInputElement>(
            ':scope [role="dialog"] input[lang="fa"]',
        ),
    ];
}

function keepDraft(): void {
    localStorage.setItem(
        `editor-draft:${VISION_FILE}`,
        JSON.stringify({
            baseSha: null,
            savedAt: '2026-10-10T08:00:00.000Z',
            text: '# پشت‌بام\n\nنیمه‌کاره',
        }),
    );
}

async function pick(field: number, option: string): Promise<void> {
    const select =
        document.body.querySelectorAll<HTMLElement>('[role="combobox"]')[field];
    focus(select);
    press(select ?? null, 'Enter');
    await settle();
    press(roleNamed('option', option), 'Enter');
    await settle();
}

function posted(sent: readonly SentRequest[]): unknown[] {
    return sent
        .filter(({ method }) => method === 'POST')
        .map(({ body }) => body);
}

function question(): Element | null {
    return document.body.querySelector('[role="alertdialog"]');
}

function wordsOf(message: Marked | undefined): string {
    return withoutDirectionMarks(message?.props.text ?? '');
}

async function submit(): Promise<void> {
    click(
        document.body.querySelector(':scope [role="dialog"] [type="submit"]'),
    );
    await settle();
}

function translations(): HTMLInputElement[] {
    return [
        ...document.body.querySelectorAll<HTMLInputElement>(
            ':scope [role="group"] input',
        ),
    ];
}

function VisionMenu() {
    const { snapshot } = useSnapshot();
    const structure = snapshot ? bookStructure(snapshot) : [];
    const vision = bookLeaves(structure).find(
        (leaf) => ownTitle(leafEntry(leaf)) === VISION,
    );
    return vision ? (
        <EntryActions node={vision} structure={structure}>
            <button aria-label="actions" type="button">
                actions
            </button>
        </EntryActions>
    ) : null;
}

describe('the windows that change the book', () => {
    beforeAll(() => structureDialog.load());

    let view: Mounted | undefined;
    let client: SnapshotClient | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        client?.stop();
        client = undefined;
        document.body.replaceChildren();
        localStorage.clear();
        vi.resetAllMocks();
    });

    async function render(
        respond?: (request: SentRequest) => null | Response,
        snapshot = sampleSnapshot(),
    ) {
        const server = fakeBookServer(respond);
        const controlled = await controlledSnapshotClient(snapshot);
        client = controlled.client;
        view = mount(
            <WithSnapshot client={controlled.client}>
                <EditingProvider api={server.api}>
                    <StructureDialogsProvider>
                        <AddEntryButton />
                        <VisionMenu />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        return { publish: controlled.publish, sent: server.sent };
    }

    it('starts in the title field', async () => {
        await render();

        click(button('Add'));
        await settle();

        expect(document.activeElement).toBe(fields()[0]);
    });

    it('names the empty field instead of only refusing', async () => {
        const { sent } = await render();
        click(button('Add'));
        await settle();
        click(roleNamed('radio', 'Note'));

        await submit();

        const [label, title] = fields();
        expect(label?.getAttribute('aria-invalid')).toBe('true');
        expect(title?.getAttribute('aria-invalid')).toBe('true');
        expect(document.activeElement).toBe(label);
        expect(textOf(dialog())).toContain('Write the name of the note first.');
        expect(textOf(dialog())).toContain('Write a title first.');
        expect(posted(sent)).toEqual([]);
    });

    it('sends the translations that were typed with the new chapter', async () => {
        const { sent } = await render();
        await add('باغ شب');
        const [english, dutch] = translations();
        expect(english?.dir).toBe('ltr');
        expect(dutch?.dir).toBe('ltr');
        type(english ?? null, ' Night garden ');

        await submit();

        expect(posted(sent)).toEqual([
            expect.objectContaining({
                entry: {
                    kind: 'chapter',
                    title: 'باغ شب',
                    titles: { en: 'Night garden' },
                    write: false,
                },
            }),
        ]);
        const [message] = toasts.success.mock.calls[0] as [Marked];
        expect(wordsOf(message)).toBe('Added “Night garden” to the book.');
    });

    it('changes only the translations of a written chapter, and clears them', async () => {
        const { sent } = await render(
            undefined,
            translatedSnapshot(sampleSnapshot()),
        );
        await choose('Rename');
        expect(fields().map(({ value }) => value)).toEqual([VISION]);
        expect(translations().map(({ value }) => value)).toEqual([
            'Garden 6',
            'Tuin 6',
        ]);
        for (const field of translations()) type(field, ' ');

        await submit();

        expect(posted(sent)).toEqual([
            {
                entry: { kind: 'chapter', number: 6 },
                expect: { file: VISION_FILE },
                manifestSha: MANIFEST_SHA,
                op: 'rename',
                titles: {},
            },
        ]);
    });

    it('asks before it throws a typed translation away', async () => {
        await render();
        click(button('Add'));
        await settle();
        type(translations()[1] ?? null, 'Nacht');

        press(dialog(), 'Escape');
        await settle();

        expect(textOf(question())).toContain('Discard what you typed?');
    });

    it('asks before it throws typed words away', async () => {
        await render();
        await add('باغ شب');

        press(dialog(), 'Escape');
        await settle();
        expect(textOf(question())).toContain('Discard what you typed?');
        click(button('Keep typing'));
        await settle();
        expect(fields()[0]?.value).toBe('باغ شب');
        expect(document.activeElement).toBe(fields()[0]);

        click(button('Cancel'));
        await settle();
        click(button('Discard'));
        await settle();
        expect(dialog()).toBeNull();
    });

    it('closes at once when nothing was typed, and gives the focus back', async () => {
        await render();
        await choose('Rename');

        press(dialog(), 'Escape');
        await settle();

        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(
            document.querySelector('[aria-label="actions"]'),
        );
    });

    it('stays open while the change is on its way', async () => {
        const answer = Promise.withResolvers<null>();
        const { api } = fakeBookServer();
        const structure = vi
            .spyOn(api, 'structure')
            .mockImplementation(async () => {
                await answer.promise;
                throw new TypeError('Failed to fetch');
            });
        const controlled = await controlledSnapshotClient(sampleSnapshot());
        client = controlled.client;
        view = mount(
            <WithSnapshot client={controlled.client}>
                <EditingProvider api={api}>
                    <StructureDialogsProvider>
                        <AddEntryButton />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        await add('باغ شب');
        await submit();

        press(dialog(), 'Escape');
        await settle();
        expect(structure).toHaveBeenCalledTimes(1);
        expect(question()).toBeNull();
        expect(fields()[0]?.value).toBe('باغ شب');

        await act(async () => {
            answer.resolve(null);
            await Promise.resolve();
        });
        await settle();
        expect(dialog()?.querySelector('[role="alert"]')).not.toBeNull();
        expect(fields()[0]?.value).toBe('باغ شب');
        expect(toasts.error).not.toHaveBeenCalled();
    });

    it('goes on with the newest book after a refusal, without losing the title', async () => {
        let isStale = true;
        const { publish, sent } = await render(({ method }) =>
            isStale && method === 'POST'
                ? Response.json(manifestChanged(), { status: 409 })
                : null,
        );
        await add('باغ شب');
        await submit();

        expect(textOf(dialog())).toContain('Nothing is lost');
        expect(toasts.error).not.toHaveBeenCalled();
        expect(button('Getting the latest version…')?.disabled).toBe(true);

        const newest = 'f'.repeat(64);
        await publish(
            sampleSnapshot({ manifestSha: newest, version: 'c'.repeat(64) }),
        );
        isStale = false;
        click(button('Go on'));
        await submit();

        expect(posted(sent)).toEqual([
            expect.objectContaining({ manifestSha: MANIFEST_SHA }),
            expect.objectContaining({
                entry: { kind: 'chapter', title: 'باغ شب', write: false },
                manifestSha: newest,
            }),
        ]);
        expect(dialog()).toBeNull();
    });

    it('opens the editor when writing starts at once', async () => {
        await render(() =>
            Response.json({
                file: 'content/book/chapters/bagh.md',
                manifestSha: NEXT_MANIFEST_SHA,
            }),
        );
        await add('باغ');
        click(roleNamed('switch', ''));

        await submit();

        expect(push).toHaveBeenCalledTimes(1);
    });

    it('says where a moved chapter stands and undoes the move', async () => {
        const { sent } = await render();

        await choose('Move down');

        const [message, options] = toasts.success.mock.calls[0] as [
            Marked,
            UndoOptions,
        ];
        expect(wordsOf(message)).toBe(`Moved “${VISION}”.`);
        expect(wordsOf(options.description)).toBe(
            'It now stands at the start of the part “پشت‌بام”.',
        );
        expect(options.action?.label).toBe('Undo');

        act(() => {
            options.action?.onClick();
        });
        await settle();
        expect(posted(sent).at(-1)).toEqual({
            expect: {},
            manifestSha: NEXT_MANIFEST_SHA,
            op: 'undo',
            to: MANIFEST_SHA,
        });
        expect(toasts.success).toHaveBeenLastCalledWith(
            'Undone. The book is as it was before.',
        );
    });

    it('moves a chapter straight to the place that was chosen', async () => {
        const { sent } = await render();
        await choose('Move to');

        await submit();
        expect(textOf(dialog())).toContain('It already stands here.');
        expect(posted(sent)).toEqual([]);

        await pick(0, 'Part 2');
        await submit();

        expect(posted(sent)).toEqual([
            {
                entry: { kind: 'chapter', number: 6 },
                expect: { file: 'content/book/part-2/vision.md' },
                manifestSha: MANIFEST_SHA,
                op: 'move',
                placement: {
                    position: 'after',
                    target: { kind: 'chapter', number: 7 },
                },
            },
        ]);
    });

    it('asks for another place when the chosen one is gone', async () => {
        let isStale = true;
        const { publish, sent } = await render(({ method }) =>
            isStale && method === 'POST'
                ? Response.json(manifestChanged(), { status: 409 })
                : null,
        );
        await choose('Move to');
        await pick(0, 'Part 2');
        await submit();
        isStale = false;
        const { chapters } = sampleSnapshot();
        await publish(
            sampleSnapshot({
                chapters: chapters.filter(({ number }) => number !== 7),
                manifestSha: NEWEST,
            }),
        );

        click(button('Go on'));
        await submit();

        expect(textOf(dialog())).toContain(
            'The place you chose no longer exists.',
        );
        expect(posted(sent)).toHaveLength(1);

        await pick(1, 'At the start');
        expect(textOf(dialog())).not.toContain('no longer exists');
        await submit();
        expect(posted(sent)[1]).toMatchObject({
            manifestSha: NEWEST,
            placement: { part: 2, position: 'end' },
        });
    });

    it('asks for another part when the chosen one is gone', async () => {
        const { publish, sent } = await render(({ method }) =>
            method === 'POST'
                ? Response.json(manifestChanged(), { status: 409 })
                : null,
        );
        await choose('Move to');
        await pick(0, 'Part 2');
        await submit();
        const { chapters, entries, parts } = sampleSnapshot();
        await publish(
            sampleSnapshot({
                chapters: chapters.filter(({ number }) => number !== 7),
                entries: entries.filter(
                    ({ kind, number }) =>
                        kind !== EntryKind.Part || number !== 2,
                ),
                manifestSha: NEWEST,
                parts: parts.filter(({ number }) => number !== 2),
            }),
        );

        click(button('Go on'));
        await submit();

        expect(textOf(dialog())).toContain(
            'The place you chose no longer exists.',
        );
        expect(
            document.body.querySelectorAll('[role="combobox"]'),
        ).toHaveLength(1);
        expect(posted(sent)).toHaveLength(1);
    });

    it('undoes the new title of a written chapter and says that the outline follows', async () => {
        const { sent } = await render(({ method }) =>
            method === 'POST'
                ? Response.json({ manifestSha: MANIFEST_SHA, text: RETITLED })
                : null,
        );
        await choose('Rename');
        type(fields()[0] ?? null, 'بام سبز');
        await submit();

        const [message, options] = toasts.success.mock.calls[0] as [
            Marked,
            UndoOptions,
        ];
        expect(wordsOf(message)).toBe('Renamed.');
        expect(wordsOf(options.description)).toBe(
            'The outline of the book shows the new title in a moment.',
        );

        act(() => {
            options.action?.onClick();
        });
        await settle();

        expect(posted(sent).at(-1)).toEqual({
            expect: {},
            manifestSha: MANIFEST_SHA,
            op: 'undo',
            text: RETITLED,
            to: MANIFEST_SHA,
        });
    });

    it('changes no title while its text has unsaved changes, and undoes none either', async () => {
        const { sent } = await render(({ method }) =>
            method === 'POST'
                ? Response.json({ manifestSha: MANIFEST_SHA, text: RETITLED })
                : null,
        );
        keepDraft();
        await choose('Rename');
        expect(textOf(dialog())).toContain('changes that are not saved yet');
        type(fields()[0] ?? null, 'بام سبز');
        await submit();
        expect(textOf(dialog())).toContain('changes that are not saved yet');
        expect(posted(sent)).toEqual([]);

        localStorage.clear();
        await submit();
        expect(dialog()).toBeNull();
        expect(posted(sent)).toHaveLength(1);

        keepDraft();
        const [, options] = toasts.success.mock.calls[0] as [
            Marked,
            UndoOptions,
        ];
        act(() => {
            options.action?.onClick();
        });
        await settle();
        expect(posted(sent)).toHaveLength(1);
        expect(toasts.error.mock.calls[0]?.[0]).toContain(
            'changes that are not saved yet',
        );
    });
});
