import { act, type ReactElement } from 'react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';
import {
    fakeBookServer,
    NEXT_MANIFEST_SHA,
} from '~tests/unit/components/editor/fakeBookServer';
import {
    sampleSnapshot,
    withChapterBefore,
} from '~tests/unit/components/fixtures';
import {
    controlledSnapshotClient,
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { ChapterTable } from '~/components/overview/ChapterTable';
import { useSnapshot } from '~/hooks/useSnapshot';
import { EntryKind } from '~/lib/book/snapshot';
import { withoutDirectionMarks } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const NOW = Date.parse('2026-10-10T08:00:00.000Z');

const snapshot = sampleSnapshot();
const workspace = await seededSnapshotClient(snapshot);

function header(view: Mounted, name: string): HTMLButtonElement | null {
    return (
        [
            ...view.container.querySelectorAll<HTMLButtonElement>(
                ':scope thead button',
            ),
        ].find((button) => textOf(button) === name) ?? null
    );
}

function inWorkspace(table: ReactElement) {
    return (
        <WithSnapshot client={workspace}>
            <EditingProvider>
                <StructureDialogsProvider>{table}</StructureDialogsProvider>
            </EditingProvider>
        </WithSnapshot>
    );
}

function LiveTable() {
    const { snapshot: live } = useSnapshot();
    return live ? <ChapterTable now={NOW} snapshot={live} /> : null;
}

function longBook(count: number) {
    const chapters = Array.from({ length: count }, (_, number) => ({
        label: `فصل ${String(number)}`,
        number,
        pages: { end: number + 1, start: number + 1 },
        part: 1,
        planned: true,
        sections: [],
        title: `عنوان ${String(number)}`,
        words: 0,
    }));
    return {
        chapters,
        entries: [
            { kind: EntryKind.Part, number: 1 },
            ...chapters.map(({ number }) => ({
                kind: EntryKind.Chapter,
                number,
            })),
        ],
        notes: [],
        parts: snapshot.parts.filter((part) => part.number === 1),
    };
}

function nameOf(element: Element): string {
    return withoutDirectionMarks(element.getAttribute('aria-label') ?? '');
}

function nextPage(view: Mounted): Element | null {
    return view.container.querySelector(
        ':scope button[aria-label="Next page"]',
    );
}

function pager(view: Mounted): Element | null {
    return view.container.querySelector(':scope [data-slot="table-pager"]');
}

function row(view: Mounted, key: string): HTMLTableRowElement | null {
    return view.container.querySelector<HTMLTableRowElement>(
        `:scope tbody tr[data-row="${CSS.escape(key)}"]`,
    );
}

function rowKeys(view: Mounted): string[] {
    return [
        ...view.container.querySelectorAll<HTMLTableRowElement>(
            ':scope tbody tr',
        ),
    ].map((row) => row.dataset.row ?? '');
}

describe('ChapterTable', () => {
    beforeAll(() => structureDialog.load());

    let view: Mounted | undefined;

    beforeEach(() => {
        goTo('');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('lists chapters and notes in book order under their parts', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );

        expect(rowKeys(view)).toEqual([
            'chapter-0',
            'part-1',
            'chapter-1',
            'note-1',
            'chapter-6',
            'part-2',
            'chapter-7',
        ]);
        expect(textOf(row(view, 'part-1'))).toContain('بخش نخست: خاک و آب');
    });

    it('shows pages, length and words of a written chapter', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );
        const vision = row(view, 'chapter-6');

        expect(textOf(vision?.cells[0])).toBe('6');
        expect(textOf(vision)).toContain('پشت‌بام سبز شهر');
        expect(textOf(vision)).toContain('12 to 39');
        expect(textOf(vision)).toContain('28');
        expect(textOf(vision)).toContain('12,000');
        expect(vision?.querySelector('[lang="fa"]')?.getAttribute('dir')).toBe(
            'rtl',
        );
    });

    it('opens chapters, including chapter zero, and notes in the viewer', () => {
        const mounted = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );
        view = mounted;

        expect(
            ['chapter-0', 'note-1', 'chapter-7'].map((key) =>
                row(mounted, key)?.querySelector('a')?.getAttribute('href'),
            ),
        ).toEqual(['/book?chapter=0', '/book?note=1', '/book?chapter=7']);
    });

    it('marks planned chapters instead of showing zero words', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );
        const planned = row(view, 'chapter-0');

        expect(textOf(planned?.cells[1])).toContain('Planned');
        expect(
            [...(planned?.cells ?? [])]
                .slice(2, -1)
                .every((cell) => textOf(cell) === 'No value'),
        ).toBe(true);
        expect(planned?.dataset.planned).toBe('true');
        expect(row(view, 'note-1')?.dataset.planned).toBe('false');
    });

    it('sorts a flat list by a column and flips the direction', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );

        click(header(view, 'Words'));
        expect(rowKeys(view)).toEqual([
            'chapter-6',
            'note-1',
            'chapter-0',
            'chapter-1',
            'chapter-7',
        ]);
        expect(
            header(view, 'Words')?.closest('th')?.getAttribute('aria-sort'),
        ).toBe('descending');

        click(header(view, 'Words'));
        expect(rowKeys(view).slice(0, 2)).toEqual(['note-1', 'chapter-6']);
        expect(rowKeys(view).at(-1)).toBe('chapter-7');
        expect(
            header(view, 'Words')?.closest('th')?.getAttribute('aria-sort'),
        ).toBe('ascending');
    });

    it('starts Last edited with the newest and ends with what was never edited', () => {
        goTo('?chapters-sort=-edited');
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );

        expect(rowKeys(view)[0]).toBe('chapter-6');
        expect(rowKeys(view).at(-1)).toBe('chapter-7');
    });

    it('keeps the parts while the numbers go up, and drops them on the way down', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );

        click(header(view, '#'));
        expect(rowKeys(view)).toContain('part-1');
        expect(rowKeys(view)[0]).toBe('chapter-0');
        click(header(view, '#'));
        expect(rowKeys(view)).not.toContain('part-1');
        expect(rowKeys(view)[0]).toBe('chapter-7');
    });

    it.each(['7', '۷'])('finds chapter seven by typing %s', (typed) => {
        goTo(`?chapters-q=${encodeURIComponent(typed)}`);
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );

        expect(rowKeys(view)).toEqual(['part-2', 'chapter-7']);
    });

    it('reads in Persian with Persian digits', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
            Locale.Persian,
        );

        expect(header(view, 'آخرین ویرایش')).not.toBeNull();
        expect(textOf(row(view, 'chapter-6'))).toContain('۱۲ تا ۳۹');
        expect(textOf(row(view, 'chapter-6'))).toContain('۱۲٬۰۰۰');
        expect(textOf(row(view, 'chapter-0'))).toContain('در برنامه');
    });

    it('explains an empty book', () => {
        view = mount(
            inWorkspace(
                <ChapterTable
                    now={NOW}
                    snapshot={{
                        ...snapshot,
                        chapters: [],
                        entries: [],
                        notes: [],
                        parts: [],
                    }}
                />,
            ),
        );

        expect(textOf(view.container)).toContain('No chapters yet');
    });

    it('leaves a cell without a value empty and says so to screen readers', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );
        const cells = [
            ...(row(view, 'chapter-6')?.querySelectorAll('td') ?? []),
        ].filter((cell) => cell.querySelector('.sr-only') !== null);

        expect(cells.map((cell) => textOf(cell))).toContain('No value');
        expect(textOf(view.container)).not.toContain('–');
    });

    it('shows when written chapters were last edited', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );

        expect(textOf(row(view, 'chapter-6'))).toContain('5 min ago');
        expect(textOf(header(view, 'Last edited'))).toBe('Last edited');
    });

    it('offers to start writing planned chapters and to edit written ones', async () => {
        const { api, sent } = fakeBookServer();
        const client = await seededSnapshotClient(snapshot);
        const mounted = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={api}>
                    <StructureDialogsProvider>
                        <ChapterTable now={NOW} snapshot={snapshot} />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        view = mounted;
        const start = [
            ...(row(mounted, 'chapter-0')?.querySelectorAll('button') ?? []),
        ].find((button) => nameOf(button) === 'Start writing فصل صفر');

        expect(
            row(mounted, 'chapter-6')
                ?.querySelector('a[aria-label^="Edit"]')
                ?.getAttribute('href'),
        ).toBe(
            `/edit?file=${encodeURIComponent('content/book/part-2/vision.md')}`,
        );
        await act(async () => {
            start?.click();
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(sent).toEqual([]);
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        await settle();
        expect(sent.map(({ url }) => url)).toEqual([
            '/api/book/chapters/start',
        ]);
    });

    it('goes to the page of a new chapter and marks its row', async () => {
        const before = { ...snapshot, ...longBook(40) };
        const newest = longBook(41);
        const after = {
            ...before,
            ...newest,
            manifestSha: NEXT_MANIFEST_SHA,
        };
        const { client, publish } = await controlledSnapshotClient(before);
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={fakeBookServer().api}>
                    <StructureDialogsProvider>
                        <LiveTable />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        const add = [...view.container.querySelectorAll('button')].find(
            (button) => textOf(button) === 'Add',
        );
        click(add ?? null);
        type(
            document.body.querySelector(':scope [role="dialog"] input'),
            'عنوان 40',
        );
        click(
            document.body.querySelector(
                ':scope [role="dialog"] [type="submit"]',
            ),
        );
        await settle();
        expect(row(view, 'chapter-40')).toBeNull();

        await publish(after);
        await settle();

        expect(row(view, 'chapter-40')?.dataset.marked).toBe('true');
        expect(row(view, 'chapter-39')?.dataset.marked).toBe('false');
        client.stop();
    });

    it('shows a long book page by page and repeats the part it continues', () => {
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={longBook(60)} />),
        );

        expect(rowKeys(view)).toHaveLength(26);
        expect(rowKeys(view).slice(0, 2)).toEqual(['part-1', 'chapter-0']);
        expect(textOf(pager(view))).toContain('1 to 25 of 60');

        click(nextPage(view));

        expect(rowKeys(view).slice(0, 2)).toEqual(['part-1', 'chapter-25']);
        expect(textOf(pager(view))).toContain('26 to 50 of 60');
        expect(globalThis.location.search).toBe('?chapters-page=2');
    });

    it('stays on its page while the clock ticks', () => {
        goTo('?chapters-page=2');
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={longBook(60)} />),
        );

        view.rerender(
            inWorkspace(
                <ChapterTable now={NOW + 5000} snapshot={longBook(60)} />,
            ),
        );

        expect(rowKeys(view)[1]).toBe('chapter-25');
    });

    it('shows the last page when the address asks for one past the end', () => {
        goTo('?chapters-page=9');
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={longBook(60)} />),
        );

        expect(rowKeys(view)).toHaveLength(11);
        expect(nextPage(view)).toHaveProperty('disabled', true);
    });

    it('finds chapters by title or part across Persian spellings and goes back to page one', async () => {
        vi.useFakeTimers();
        goTo('?chapters-page=2');
        const mounted = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );
        view = mounted;

        type(
            mounted.container.querySelector(
                'input[aria-label="Search chapters…"]',
            ),
            'پشت بام',
        );
        await act(async () => {
            await vi.advanceTimersByTimeAsync(300);
        });
        vi.useRealTimers();

        expect(rowKeys(mounted)).toEqual(['chapter-6', 'part-2', 'chapter-7']);
        expect(globalThis.location.search).not.toContain('chapters-page');
    });

    it('filters by part and by state, keeping the part heading', () => {
        goTo('?chapters-is-part=1&chapters-is-words=planned');
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );

        expect(rowKeys(view)).toEqual(['part-1', 'chapter-1']);
        expect(
            textOf(view.container.querySelector('button[aria-label="Part"]')),
        ).toBe('بخش نخست');
    });

    it('offers a way out when nothing matches', async () => {
        goTo('?chapters-q=zzz&chapters-is-part=1');
        view = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );

        expect(textOf(view.container)).toContain('Nothing found');
        expect(textOf(pager(view))).toBe('');

        click(
            [...view.container.querySelectorAll('button')].find(
                (button) => textOf(button) === 'Reset filters',
            ) ?? null,
        );

        expect(globalThis.location.search).toBe('?chapters-q=zzz');
        click(
            view.container.querySelector('button[aria-label="Clear search"]'),
        );
        await settle(250);

        expect(rowKeys(view)).toHaveLength(7);
    });

    it('sorts titles by the Persian alphabet', () => {
        goTo('?chapters-sort=title');
        const titles = ['یاس', 'پونه', 'آویشن', 'برگ'];
        const book = longBook(titles.length);
        view = mount(
            inWorkspace(
                <ChapterTable
                    now={NOW}
                    snapshot={{
                        ...book,
                        chapters: book.chapters.map((chapter, index) => ({
                            ...chapter,
                            title: titles[index] ?? '',
                        })),
                    }}
                />,
            ),
        );

        expect(rowKeys(view)).toEqual([
            'chapter-2',
            'chapter-3',
            'chapter-1',
            'chapter-0',
        ]);
    });

    it('keeps each row with its entry when a chapter is inserted before it', () => {
        const mounted = mount(
            inWorkspace(<ChapterTable now={NOW} snapshot={snapshot} />),
        );
        view = mounted;
        const vision = row(mounted, 'chapter-6');

        mounted.rerender(
            inWorkspace(
                <ChapterTable
                    now={NOW}
                    snapshot={withChapterBefore(snapshot, 6)}
                />,
            ),
        );

        expect(row(mounted, 'chapter-7')).toBe(vision);
        expect(textOf(row(mounted, 'chapter-7'))).toContain('پشت‌بام سبز شهر');
    });
});
