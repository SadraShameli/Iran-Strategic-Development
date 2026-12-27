import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    textOf,
    type,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import type { Searcher } from '~/components/search/createSearcher';
import {
    SearchPaletteDialog,
    type SearchPaletteDialogProps,
} from '~/components/search/SearchPaletteDialog';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import type { SearchHit } from '~/lib/book/search/BookSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind } from '~/lib/book/snapshot';

const HITS: SearchHit[] = [
    {
        blockId: 'c6-b2',
        chapter: 6,
        kind: BlockKind.Paragraph,
        matchCount: 1,
        note: null,
        pages: { end: 13, start: 12 },
        score: 0.5,
        snippet: [
            { match: false, text: 'طرح ' },
            { match: true, text: 'آینده' },
            { match: false, text: ' شهر' },
        ],
    },
    {
        blockId: 'n1-b1',
        chapter: null,
        kind: BlockKind.Paragraph,
        matchCount: 1,
        note: 1,
        pages: { end: 11, start: 11 },
        score: 0.5,
        snippet: [{ match: true, text: 'آینده' }],
    },
];

const structure = bookStructure(sampleSnapshot());

function fakeSearcher(hits: readonly SearchHit[] = HITS): Searcher {
    return { search: vi.fn(() => ({ hits, page: 1, total: hits.length + 5 })) };
}

function headings(): string[] {
    return [...document.body.querySelectorAll('[cmdk-group-heading]')].map(
        (heading) => textOf(heading),
    );
}

function input(): HTMLInputElement | null {
    return document.body.querySelector('[cmdk-input]');
}

function item(text: string): Element | null {
    return (
        [...document.body.querySelectorAll('[cmdk-item]')].find((candidate) =>
            textOf(candidate).includes(text),
        ) ?? null
    );
}

function items(): string[] {
    return [...document.body.querySelectorAll('[cmdk-item]')].map((item) =>
        textOf(item),
    );
}

async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 150));
    });
}

describe('SearchPaletteDialog', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    function render(overrides: Partial<SearchPaletteDialogProps> = {}) {
        const props: SearchPaletteDialogProps = {
            isOpen: true,
            onNavigate: vi.fn(),
            onCloseAutoFocus: vi.fn(),
            onOpenChange: vi.fn(),
            pageCount: 60,
            searcher: fakeSearcher(),
            status: SnapshotStatus.Ready,
            structure,
            ...overrides,
        };
        view = mount(<SearchPaletteDialog {...props} />);
        return props;
    }

    it('lists every chapter and note in book order under their parts', () => {
        const props = render();

        expect(items()).toEqual([
            expect.stringContaining('پیش از کاشت'),
            expect.stringContaining('سیمای باغچه‌های شهر'),
            expect.stringContaining('از خاک شهر تا انتخاب گلدان'),
            expect.stringContaining('پشت‌بام سبز شهر'),
            expect.stringContaining('برداشت محصول'),
        ]);
        expect(headings()).toEqual(['بخش نخست: خاک و آب', 'بخش دوم: پشت‌بام']);
        press(input(), 'ArrowDown');
        press(input(), 'Enter');

        expect(props.onNavigate).toHaveBeenCalledWith('/book?chapter=1');
    });

    it('opens chapter zero and notes', () => {
        const props = render();

        click(item('پیش از کاشت'));
        click(item('از خاک شهر تا انتخاب گلدان'));

        expect(props.onNavigate).toHaveBeenNthCalledWith(1, '/book?chapter=0');
        expect(props.onNavigate).toHaveBeenNthCalledWith(2, '/book?note=1');
    });

    it('marks planned chapters', () => {
        render();

        expect(textOf(item('پیش از کاشت'))).toContain('Planned');
        expect(textOf(item('پشت‌بام سبز شهر'))).not.toContain('Planned');
    });

    it('finds chapters by title in any spelling as you type', async () => {
        const props = render({ searcher: fakeSearcher([]) });

        type(input(), 'باغچه‌هاي');
        await settle();

        expect(items()).toEqual([
            expect.stringContaining('سیمای باغچه‌های شهر'),
        ]);
        press(input(), 'Enter');
        expect(props.onNavigate).toHaveBeenCalledWith('/book?chapter=1');
    });

    it('offers the page and the chapter of a number typed in any digits', async () => {
        const props = render({ searcher: fakeSearcher([]) });

        type(input(), '۷');
        await settle();

        expect(items()).toEqual([
            'Go to page 7',
            expect.stringContaining('برداشت محصول'),
        ]);
        press(input(), 'Enter');
        expect(props.onNavigate).toHaveBeenCalledWith('/book?page=7');
    });

    it('shows ranked matches with their chapter or note and marked words', async () => {
        const search = vi.fn(() => ({ hits: HITS, page: 1, total: 7 }));
        render({ searcher: { search } });

        type(input(), 'آینده');
        await settle();

        expect(search).toHaveBeenLastCalledWith({
            limit: 8,
            mode: MatchMode.Substring,
            query: 'آینده',
        });
        expect(
            [...document.body.querySelectorAll(':scope [cmdk-item] mark')].map(
                (mark) => mark.textContent,
            ),
        ).toEqual(['آینده', 'آینده']);
        expect(items()[0]).toContain('فصل ششم');
        expect(items()[0]).toContain('pp. 12 to 13');
        expect(items()[1]).toContain('یادداشت گیاه‌شناختی');
        expect(
            document.body
                .querySelector(':scope [cmdk-item] mark')
                ?.closest('[lang="fa"]')
                ?.getAttribute('dir'),
        ).toBe('rtl');
    });

    it('opens the chosen match on its page with the query highlighted', async () => {
        const props = render();

        type(input(), 'آینده');
        await settle();
        press(input(), 'Enter');

        expect(props.onNavigate).toHaveBeenCalledWith(
            `/book?page=12&q=${encodeURIComponent('آینده')}`,
        );
    });

    it('offers to jump to a page number typed in any digits', async () => {
        const props = render();

        type(input(), '۳۷');
        await settle();

        expect(items()[0]).toBe('Go to page 37');
        press(input(), 'Enter');
        expect(props.onNavigate).toHaveBeenCalledWith('/book?page=37');
    });

    it('links to the full results page', async () => {
        const props = render();

        type(input(), 'آینده');
        await settle();
        const all = item('See all');

        expect(textOf(all)).toBe('See all 7 results');
        click(all);
        expect(props.onNavigate).toHaveBeenCalledWith(
            `/search?q=${encodeURIComponent('آینده')}`,
        );
    });

    it('says when nothing matches', async () => {
        render({ searcher: fakeSearcher([]) });

        type(input(), 'zzz');
        await settle();

        expect(textOf(document.body)).toContain('Nothing found');
        expect(textOf(document.body)).not.toContain('zzz');
    });

    it('says how many pages the book has for a number that is too high', async () => {
        render();

        type(input(), '99');
        await settle();

        expect(textOf(document.body)).toContain('The book has 60 pages.');
        expect(items()[0]).toContain('فصل ششم');
    });

    it('shows six matching chapters and then all of them', async () => {
        const entry = structure.find((node) => 'chapter' in node);
        if (!entry) throw new Error('no chapter');
        const many = Array.from({ length: 9 }, (_, number) => ({
            ...entry,
            chapter: { ...entry.chapter, number, title: 'شهر' },
        }));
        render({ searcher: fakeSearcher([]), structure: many });

        type(input(), 'شهر');
        await settle();
        expect(items()).toHaveLength(7);
        click(item('Show all 9 chapters and notes'));

        expect(items()).toHaveLength(9);
        expect(
            document.body.querySelector<HTMLElement>(
                ':scope [cmdk-item][aria-selected="true"]',
            )?.dataset.value,
        ).toBe('chapter-6');
    });

    it('follows the direction of the typed text', () => {
        render();
        expect(input()?.hasAttribute('dir')).toBe(false);

        type(input(), 'آینده');
        expect(input()?.getAttribute('dir')).toBe('auto');
    });

    it('selects the old word when it opens again', async () => {
        const props = render();
        type(input(), 'آینده');
        const again = (isOpen: boolean) => {
            view?.rerender(<SearchPaletteDialog {...props} isOpen={isOpen} />);
        };
        again(false);
        await settle();
        again(true);
        await settle();

        expect(input()?.value).toBe('آینده');
        expect([input()?.selectionStart, input()?.selectionEnd]).toEqual([
            0, 5,
        ]);
    });

    it.each(['', 'آینده'])(
        'shows the shape of the rows while the book is loading (%j)',
        async (query) => {
            render({
                searcher: null,
                status: SnapshotStatus.Loading,
                structure: [],
            });
            type(input(), query);
            await settle();

            expect(document.body.querySelector('[aria-busy]')).not.toBeNull();
            expect(textOf(document.body)).not.toContain('No chapters yet');
            expect(textOf(document.body)).not.toContain('next update');
        },
    );

    it('says when the book has nothing to search', async () => {
        render({ searcher: null });

        type(input(), 'آینده');
        await settle();

        expect(textOf(document.body)).toContain(
            'Search becomes available after the next update',
        );
    });

    it('explains a book without chapters', () => {
        render({ structure: [] });

        expect(textOf(document.body)).toContain('No chapters yet');
    });
});
