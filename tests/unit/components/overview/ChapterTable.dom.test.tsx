import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { ChapterTable } from '~/components/overview/ChapterTable';
import { EntryKind } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';

import { goTo } from '../../../stubs/addressBar';
import { click, mount, type Mounted, textOf, type } from '../dom';
import { fakeBookServer } from '../editor/fakeBookServer';
import { sampleSnapshot, withChapterBefore } from '../fixtures';
import { seededSnapshotClient, WithSnapshot } from '../seededSnapshot';

vi.mock('next/navigation', async () => import('../../../stubs/addressBar'));

const NOW = Date.parse('2026-10-10T08:00:00.000Z');

const snapshot = sampleSnapshot();

function header(view: Mounted, name: string): HTMLButtonElement | null {
    return (
        [
            ...view.container.querySelectorAll<HTMLButtonElement>(
                ':scope thead button',
            ),
        ].find((button) => textOf(button) === name) ?? null
    );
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
    let view: Mounted | undefined;

    beforeEach(() => {
        goTo('');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('lists chapters and notes in book order under their parts', () => {
        view = mount(<ChapterTable now={NOW} snapshot={snapshot} />);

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
        view = mount(<ChapterTable now={NOW} snapshot={snapshot} />);
        const vision = row(view, 'chapter-6');

        expect(textOf(vision?.cells[0])).toBe('6');
        expect(textOf(vision)).toContain('پشت‌بام سبز شهر');
        expect(textOf(vision)).toContain('12–39');
        expect(textOf(vision)).toContain('28');
        expect(textOf(vision)).toContain('12,000');
        expect(vision?.querySelector('[lang="fa"]')?.getAttribute('dir')).toBe(
            'rtl',
        );
    });

    it('opens chapters, including chapter zero, and notes in the viewer', () => {
        const mounted = mount(<ChapterTable now={NOW} snapshot={snapshot} />);
        view = mounted;

        expect(
            ['chapter-0', 'note-1', 'chapter-7'].map((key) =>
                row(mounted, key)?.querySelector('a')?.getAttribute('href'),
            ),
        ).toEqual(['/book?chapter=0', '/book?note=1', '/book?chapter=7']);
    });

    it('marks planned chapters instead of showing zero words', () => {
        view = mount(<ChapterTable now={NOW} snapshot={snapshot} />);
        const planned = row(view, 'chapter-0');

        expect(textOf(planned)).toContain('Planned');
        expect(planned?.dataset.planned).toBe('true');
        expect(row(view, 'note-1')?.dataset.planned).toBe('false');
    });

    it('sorts a flat list by a column and flips the direction', () => {
        view = mount(<ChapterTable now={NOW} snapshot={snapshot} />);

        click(header(view, 'Words'));
        expect(rowKeys(view)).toEqual([
            'chapter-0',
            'chapter-1',
            'chapter-7',
            'note-1',
            'chapter-6',
        ]);
        expect(
            header(view, 'Words')?.closest('th')?.getAttribute('aria-sort'),
        ).toBe('ascending');

        click(header(view, 'Words'));
        expect(rowKeys(view).slice(0, 2)).toEqual(['chapter-6', 'note-1']);
        expect(
            header(view, 'Words')?.closest('th')?.getAttribute('aria-sort'),
        ).toBe('descending');
    });

    it('reads in Persian with Persian digits', () => {
        view = mount(
            <ChapterTable now={NOW} snapshot={snapshot} />,
            Locale.Persian,
        );

        expect(header(view, 'آخرین ویرایش')).not.toBeNull();
        expect(textOf(row(view, 'chapter-6'))).toContain('۱۲ تا ۳۹');
        expect(textOf(row(view, 'chapter-6'))).toContain('۱۲٬۰۰۰');
        expect(textOf(row(view, 'chapter-0'))).toContain('در برنامه');
    });

    it('explains an empty book', () => {
        view = mount(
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
        );

        expect(textOf(view.container)).toContain('No chapters yet');
    });

    it('shows when written chapters were last edited', () => {
        view = mount(<ChapterTable now={NOW} snapshot={snapshot} />);

        expect(textOf(row(view, 'chapter-6'))).toContain('5m ago');
        expect(textOf(header(view, 'Last edited'))).toBe('Last edited');
    });

    it('offers to start writing planned chapters and to edit written ones', async () => {
        const { api, sent } = fakeBookServer();
        const client = await seededSnapshotClient(snapshot);
        const mounted = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={api} isEnabled>
                    <StructureDialogsProvider>
                        <ChapterTable now={NOW} snapshot={snapshot} />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        view = mounted;
        const start = [
            ...(row(mounted, 'chapter-0')?.querySelectorAll('button') ?? []),
        ].find((button) => textOf(button) === 'Start writing');

        expect(
            row(mounted, 'chapter-6')
                ?.querySelector('a[aria-label="Edit"]')
                ?.getAttribute('href'),
        ).toBe(
            `/edit?file=${encodeURIComponent('content/book/part-2/vision.md')}`,
        );
        await act(async () => {
            start?.click();
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(sent.map(({ url }) => url)).toEqual([
            '/api/book/chapters/start',
        ]);
    });

    it('stays read-only outside the live preview', () => {
        view = mount(<ChapterTable now={NOW} snapshot={snapshot} />);

        expect(textOf(view.container)).not.toContain('Start writing');
        expect(view.container.querySelector('a[aria-label="Edit"]')).toBeNull();
    });

    it('shows a long book page by page and repeats the part it continues', () => {
        view = mount(<ChapterTable now={NOW} snapshot={longBook(60)} />);

        expect(rowKeys(view)).toHaveLength(26);
        expect(rowKeys(view).slice(0, 2)).toEqual(['part-1', 'chapter-0']);
        expect(textOf(pager(view))).toContain('1–25 of 60');

        click(nextPage(view));

        expect(rowKeys(view).slice(0, 2)).toEqual(['part-1', 'chapter-25']);
        expect(textOf(pager(view))).toContain('26–50 of 60');
        expect(globalThis.location.search).toBe('?chapters-page=2');
    });

    it('stays on its page while the clock ticks', () => {
        goTo('?chapters-page=2');
        view = mount(<ChapterTable now={NOW} snapshot={longBook(60)} />);

        view.rerender(
            <ChapterTable now={NOW + 5000} snapshot={longBook(60)} />,
        );

        expect(rowKeys(view)[1]).toBe('chapter-25');
    });

    it('shows the last page when the address asks for one past the end', () => {
        goTo('?chapters-page=9');
        view = mount(<ChapterTable now={NOW} snapshot={longBook(60)} />);

        expect(rowKeys(view)).toHaveLength(11);
        expect(nextPage(view)).toHaveProperty('disabled', true);
    });

    it('finds chapters by title or part across Persian spellings and goes back to page one', async () => {
        vi.useFakeTimers();
        goTo('?chapters-page=2');
        const mounted = mount(<ChapterTable now={NOW} snapshot={snapshot} />);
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
        view = mount(<ChapterTable now={NOW} snapshot={snapshot} />);

        expect(rowKeys(view)).toEqual(['part-1', 'chapter-1']);
        expect(
            textOf(view.container.querySelector('button[aria-label="Part"]')),
        ).toBe('بخش نخست');
    });

    it('offers a way out when nothing matches', () => {
        goTo('?chapters-q=zzz');
        view = mount(<ChapterTable now={NOW} snapshot={snapshot} />);

        expect(textOf(view.container)).toContain('Nothing matches');
        expect(textOf(pager(view))).toContain('0–0 of 0');

        click(
            [...view.container.querySelectorAll('button')].find(
                (button) => textOf(button) === 'Reset',
            ) ?? null,
        );

        expect(rowKeys(view)).toHaveLength(7);
        expect(globalThis.location.search).toBe('');
    });

    it('sorts titles by the Persian alphabet', () => {
        goTo('?chapters-sort=title');
        const titles = ['یاس', 'پونه', 'آویشن', 'برگ'];
        const book = longBook(titles.length);
        view = mount(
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
        );

        expect(rowKeys(view)).toEqual([
            'chapter-2',
            'chapter-3',
            'chapter-1',
            'chapter-0',
        ]);
    });

    it('keeps each row with its entry when a chapter is inserted before it', () => {
        const mounted = mount(<ChapterTable now={NOW} snapshot={snapshot} />);
        view = mounted;
        const vision = row(mounted, 'chapter-6');

        mounted.rerender(
            <ChapterTable
                now={NOW}
                snapshot={withChapterBefore(snapshot, 6)}
            />,
        );

        expect(row(mounted, 'chapter-7')).toBe(vision);
        expect(textOf(row(mounted, 'chapter-7'))).toContain('پشت‌بام سبز شهر');
    });
});
