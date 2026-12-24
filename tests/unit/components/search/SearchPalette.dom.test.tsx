import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Searcher } from '~/components/search/createSearcher';
import type { SearchHit } from '~/lib/book/search/BookSearch';

import {
    SearchPaletteDialog,
    type SearchPaletteDialogProps,
} from '~/components/search/SearchPalette';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind } from '~/lib/book/snapshot';

import { click, mount, type Mounted, press, textOf, type } from '../dom';
import { sampleSnapshot } from '../fixtures';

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
    return { search: vi.fn(() => ({ hits, total: hits.length + 5 })) };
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
            onOpenChange: vi.fn(),
            pageCount: 60,
            searcher: fakeSearcher(),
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
        const search = vi.fn(() => ({ hits: HITS, total: 7 }));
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
        expect(items()[0]).not.toContain('pp.');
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

        expect(textOf(document.body)).toContain('No matches for “zzz”');
    });

    it('says when search is not ready yet', async () => {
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
