import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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
    controlledSnapshotClient,
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { FilePicker } from '~/components/editor/FilePicker';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { EntryKind } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';

import { fakeBookServer, NEXT_MANIFEST_SHA } from './fakeBookServer';

const push = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const code = vi.hoisted(() => ({ isAsked: false }));

vi.mock('~/components/editor/ChapterEditor', () => {
    code.isAsked = true;
    return { ChapterEditor: () => null };
});

const GONE = 'content/book/gone.md';
const WATER = 'content/book/water.md';
const VISION = 'content/book/part-2/vision.md';
const FILES = ['content/book/کاشت-سبزی‌ها.md', WATER];

function clearButton(): HTMLButtonElement | null {
    return document.body.querySelector<HTMLButtonElement>(
        '[aria-label="Clear search"]',
    );
}

function options(): HTMLElement[] {
    return [...document.body.querySelectorAll<HTMLElement>('[role="option"]')];
}

describe('choosing a file', () => {
    beforeAll(() => structureDialog.load());

    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        push.mockReset();
    });

    async function open({
        locale = Locale.English,
        removed = [],
        titles = {},
    }: {
        locale?: Locale;
        removed?: readonly string[];
        titles?: Readonly<Record<string, string>>;
    } = {}) {
        const answer = Promise.withResolvers<Response>();
        const { api, sent } = fakeBookServer(({ url }) =>
            url.endsWith('/content')
                ? Response.json({
                      files: FILES,
                      looseNotes: { [WATER]: 'یادداشت آب' },
                      removed,
                      titles,
                  })
                : null,
        );
        const startWriting = vi
            .spyOn(api, 'startWriting')
            .mockImplementation(async () => {
                await answer.promise;
                return {
                    file: 'content/book/new.md',
                    kind: 'saved' as never,
                    manifestSha: NEXT_MANIFEST_SHA,
                    text: null,
                };
            });
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={api}>
                    <StructureDialogsProvider>
                        <AddEntryButton />
                        <FilePicker />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
            locale,
        );
        await settle(10);
        return {
            finish: async () => {
                await act(async () => {
                    answer.resolve(new Response());
                    await Promise.resolve();
                });
                await settle();
            },
            sent,
            startWriting,
        };
    }

    it('fetches the editor when a person points at the list', async () => {
        vi.stubGlobal('requestIdleCallback', vi.fn());
        await open();
        expect(code.isAsked).toBe(false);

        act(() => {
            options()[0]?.dispatchEvent(
                new PointerEvent('pointerover', { bubbles: true }),
            );
        });

        await vi.waitFor(() => {
            expect(code.isAsked).toBe(true);
        });
    });

    it.each(['كاشت-سبزی', 'سبزيها', 'سبزی ها'])(
        'finds «%s» in every spelling',
        async (query) => {
            await open();

            type(document.body.querySelector('input'), query);
            await settle();

            expect(options().map((option) => textOf(option))).toEqual([
                expect.stringContaining('کاشت-سبزی‌ها.md'),
                expect.stringContaining('back in the book'),
            ]);
        },
    );

    it('names a text outside the book and a removed one by its own title, with one request', async () => {
        const { sent } = await open({
            removed: [GONE],
            titles: { [GONE]: 'باغ کهنه', [WATER]: 'آب پاک' },
        });

        const rows = options().map((option) => textOf(option));
        expect(rows).toContain('آب پاک');
        expect(rows).toContain('باغ کهنه');
        expect(rows).toContain('کاشت-سبزی‌ها.md');
        expect(rows).not.toContain('water.md');
        expect(sent.map(({ url }) => url)).toEqual(['/api/book/content']);
    });

    it('reads the list again when the order of the book changed, and keeps the search', async () => {
        const answers = [
            { files: [VISION], removed: [] },
            {
                files: [VISION],
                removed: [],
                titles: { [VISION]: 'پشت‌بام سبز شهر' },
            },
        ];
        const { api, sent } = fakeBookServer(() =>
            Response.json(answers.shift()),
        );
        const { client, publish } =
            await controlledSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={api}>
                    <StructureDialogsProvider>
                        <FilePicker />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        await settle(10);
        type(document.body.querySelector('input'), 'پشت‌بام سبز');
        await settle();
        expect(options()).toHaveLength(1);

        const { chapters, entries } = sampleSnapshot();
        await publish(
            sampleSnapshot({
                chapters: chapters.filter(({ number }) => number !== 6),
                entries: entries.filter(
                    ({ kind, number }) =>
                        kind !== EntryKind.Chapter || number !== 6,
                ),
                manifestSha: 'e'.repeat(64),
            }),
        );
        await settle(10);
        client.stop();

        expect(sent).toHaveLength(2);
        expect(document.body.querySelector('input')?.value).toBe('پشت‌بام سبز');
        expect(options().map((option) => textOf(option))).toEqual([
            'پشت‌بام سبز شهر',
            expect.stringContaining('back in the book'),
        ]);
    });

    it('names its list and field in the language of the page', async () => {
        await open({ locale: Locale.Persian });

        expect(
            document.body
                .querySelector('[role="listbox"]')
                ?.getAttribute('aria-label'),
        ).toBe('روی کدام متن کار می‌کنید؟');
        const field = document.body.querySelector('input');
        const id = field?.getAttribute('aria-labelledby') ?? '';
        const label = document.querySelector(`#${CSS.escape(id)}`);
        expect(textOf(label)).toBe('جست‌وجوی فصل…');
    });

    it('follows the direction of the typed word and clears it with one press', async () => {
        await open();
        const all = options().length;
        const input = document.body.querySelector('input');
        expect(input?.hasAttribute('dir')).toBe(false);
        expect(clearButton()).toBeNull();

        type(input, 'سبزی');
        await settle();
        expect(input?.getAttribute('dir')).toBe('auto');
        expect(options().length).toBeLessThan(all);
        press(clearButton(), 'Enter');
        expect(push).not.toHaveBeenCalled();
        click(clearButton());
        await settle();

        expect(input?.value).toBe('');
        expect(options()).toHaveLength(all);
        expect(document.activeElement).toBe(input);
        expect(clearButton()).toBeNull();
    });

    it('says that nothing was found like the other lists do', async () => {
        await open();

        type(document.body.querySelector('input'), 'qqqq');
        await settle();

        const empty = document.body.querySelector('[role="status"]');
        expect(textOf(empty)).toContain('Nothing found');
        expect(textOf(empty)).toContain('Check the spelling');
    });

    it('puts a text back in the book at the chosen place, as the note it was', async () => {
        const { sent } = await open({ titles: { [WATER]: 'آب پاک' } });
        const back = options().find(
            (option) =>
                textOf(option).includes('back in the book') &&
                textOf(option).includes('آب پاک'),
        );

        click(back ?? null);
        expect(
            textOf(document.body.querySelector('[role="dialog"]')),
        ).toContain('آب پاک');
        click(
            document.body.querySelector(
                ':scope [role="dialog"] [type="submit"]',
            ),
        );
        await settle();

        expect(
            sent.find(({ method }) => method === 'POST')?.body,
        ).toMatchObject({
            entry: { file: WATER, kind: 'note', label: 'یادداشت آب' },
            expect: { title: 'پشت‌بام' },
            op: 'put-back',
            placement: {
                position: 'after',
                target: { kind: 'part', number: 2 },
            },
        });
    });

    it('starts a planned chapter once, however often it is clicked', async () => {
        const { finish, startWriting } = await open();
        const planned = options().find((option) =>
            textOf(option).endsWith('Start writing'),
        );
        if (!planned) throw new Error('nothing is planned');

        click(planned);
        expect(startWriting).not.toHaveBeenCalled();
        const submit = document.body.querySelector<HTMLButtonElement>(
            '[data-slot="alert-dialog-action"]',
        );
        click(submit);
        click(submit);
        expect(submit?.disabled).toBe(true);
        expect(submit?.querySelector('[data-slot="spinner"]')).not.toBeNull();
        await finish();

        expect(startWriting).toHaveBeenCalledTimes(1);
        expect(push).toHaveBeenCalledTimes(1);
    });
});
