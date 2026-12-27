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

import type { SearchFilters } from '~/components/search/searchLocation';
import {
    SearchResults,
    type SearchResultsProps,
} from '~/components/search/SearchResults';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { type SearchHit, SearchOrder } from '~/lib/book/search/BookSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind, EntryKind } from '~/lib/book/snapshot';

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
            { match: true, text: 'باغچه‌ای' },
            { match: false, text: ' آینده شهر' },
        ],
    },
    {
        blockId: 'n1-b1',
        chapter: null,
        kind: BlockKind.Quote,
        matchCount: 1,
        note: 1,
        pages: { end: 11, start: 11 },
        score: 0.5,
        snippet: [{ match: true, text: 'باغچه' }],
    },
];

const FILTERS: SearchFilters = {
    kind: null,
    mode: MatchMode.Substring,
    order: SearchOrder.BestMatch,
    page: 1,
    query: 'باغچه',
    scope: null,
    size: 25,
};

const structure = bookStructure(sampleSnapshot());

function button(name: string): HTMLElement | null {
    return (
        [...document.body.querySelectorAll<HTMLElement>('button')].find(
            (candidate) =>
                textOf(candidate) === name ||
                candidate.getAttribute('aria-label') === name,
        ) ?? null
    );
}

function choices(): HTMLElement[] {
    return [
        ...document.body.querySelectorAll<HTMLElement>(
            ':scope [data-slot="select-content"] [role="option"]',
        ),
    ];
}

function choose(label: string, choice: string): void {
    click(trigger(label));
    click(choices().find((option) => textOf(option).includes(choice)) ?? null);
}

function results(): HTMLElement[] {
    return [
        ...document.body.querySelectorAll<HTMLElement>(
            ':scope [aria-label="Search results"] [role="option"]',
        ),
    ];
}

function searchBox(): HTMLInputElement | null {
    return document.body.querySelector('input[role="combobox"]');
}

function trigger(label: string): HTMLElement | null {
    return document.body.querySelector(
        `button[aria-label="${CSS.escape(label)}"]`,
    );
}

describe('SearchResults', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    function render(
        overrides: Partial<SearchResultsProps> = {},
    ): SearchResultsProps {
        const props: SearchResultsProps = {
            filters: FILTERS,
            isLoading: false,
            isPending: false,
            isReady: true,
            onFiltersChange: vi.fn(),
            onOpen: vi.fn(),
            outcome: { hits: HITS, page: 1, total: 2 },
            pageSize: 25,
            structure,
            ...overrides,
        };
        view = mount(<SearchResults {...props} />);
        return props;
    }

    it('invites a search before anything is typed', () => {
        render({ filters: { ...FILTERS, query: '' }, outcome: null });

        expect(textOf(document.body)).toContain(
            'Search every word of the book',
        );
        expect(results()).toHaveLength(0);
    });

    it('lists matches with their chapter or note, pages, kind and marked words', () => {
        render();
        const [chapter, note] = results();

        expect(results()).toHaveLength(2);
        expect(textOf(chapter)).toContain('فصل ششم');
        expect(textOf(chapter)).toContain('pp. 12 to 13');
        expect(textOf(chapter)).toContain('Paragraph');
        expect(chapter?.querySelector('mark')?.textContent).toBe('باغچه‌ای');
        expect(chapter?.getAttribute('href')).toBe(
            `/book?page=12&q=${encodeURIComponent('باغچه')}`,
        );
        expect(textOf(note)).toContain('یادداشت گیاه‌شناختی');
        expect(textOf(note)).toContain('p. 11');
    });

    it('holds nothing inside a result that can be reached on its own', () => {
        render();

        for (const result of results()) {
            expect(result.querySelector('a, button, [tabindex]')).toBeNull();
        }
    });

    it('counts the matches and turns the pages', () => {
        const filters = { ...FILTERS, page: 2 };
        const props = render({
            filters,
            outcome: { hits: HITS, page: 2, total: 1394 },
        });

        expect(textOf(document.body)).toContain('1,394 results');
        expect(textOf(document.body)).toContain('26 to 50 of 1,394');
        click(button('Next page'));
        expect(props.onFiltersChange).toHaveBeenLastCalledWith({
            ...filters,
            page: 3,
        });
    });

    it('starts at the first page after every other choice', () => {
        const props = render({ filters: { ...FILTERS, page: 4 } });

        type(searchBox(), 'شهر');
        choose('Order', 'Order of the book');
        choose('Kind of text', 'Quote');

        expect(props.onFiltersChange).toHaveBeenNthCalledWith(1, {
            ...FILTERS,
            query: 'شهر',
        });
        expect(props.onFiltersChange).toHaveBeenNthCalledWith(2, {
            ...FILTERS,
            order: SearchOrder.Book,
        });
        expect(props.onFiltersChange).toHaveBeenNthCalledWith(3, {
            ...FILTERS,
            kind: BlockKind.Quote,
        });
    });

    it('scrolls to a result chosen with the keys, never to one under the mouse', () => {
        const scrollIntoView = vi
            .spyOn(Element.prototype, 'scrollIntoView')
            .mockReturnValue();
        render();

        act(() => {
            results()[1]?.dispatchEvent(
                new MouseEvent('mousemove', { bubbles: true }),
            );
        });
        expect(results()[1]?.getAttribute('aria-selected')).toBe('true');
        expect(scrollIntoView).not.toHaveBeenCalled();
        press(searchBox(), 'ArrowUp');
        expect(scrollIntoView.mock.contexts).toEqual([
            results()[0]?.parentElement,
        ]);
        scrollIntoView.mockRestore();
    });

    it('starts the name of the chapter at the side where the text begins', () => {
        const [hit] = HITS;
        if (!hit) throw new Error('no hit');
        const english = {
            ...hit,
            blockId: 'english',
            snippet: [{ match: true, text: 'How does it operate?' }],
        };
        render({ outcome: { hits: [hit, english], page: 1, total: 2 } });

        expect(
            results().map((result) =>
                result
                    .querySelector('[data-slot="item-header"]')
                    ?.getAttribute('dir'),
            ),
        ).toEqual(['rtl', 'ltr']);
    });

    it('reports the query as it is typed and clears it', () => {
        const props = render();

        type(searchBox(), 'شهر');
        click(button('Clear search'));

        expect(props.onFiltersChange).toHaveBeenNthCalledWith(1, {
            ...FILTERS,
            query: 'شهر',
        });
        expect(props.onFiltersChange).toHaveBeenNthCalledWith(2, {
            ...FILTERS,
            query: '',
        });
    });

    it('switches the match mode', () => {
        const props = render();

        click(document.body.querySelector('[aria-label="Exact"]'));

        expect(props.onFiltersChange).toHaveBeenCalledWith({
            ...FILTERS,
            mode: MatchMode.Exact,
        });
    });

    it('offers written chapters and notes as scopes, grouped by part', () => {
        render();

        click(trigger('Search in'));

        expect(choices().map((option) => textOf(option))).toEqual([
            'All of the book',
            expect.stringContaining('از خاک شهر تا انتخاب گلدان'),
            expect.stringContaining('پشت‌بام سبز شهر'),
        ]);
    });

    it('narrows the search to a note, a chapter or the whole book', () => {
        const props = render({
            filters: {
                ...FILTERS,
                scope: { kind: EntryKind.Chapter, number: 6 },
            },
        });

        expect(textOf(trigger('Search in'))).toContain('پشت‌بام سبز شهر');
        choose('Search in', 'از خاک شهر');
        choose('Search in', 'All of the book');

        expect(props.onFiltersChange).toHaveBeenNthCalledWith(1, {
            ...FILTERS,
            scope: { kind: EntryKind.Note, number: 1 },
        });
        expect(props.onFiltersChange).toHaveBeenNthCalledWith(2, {
            ...FILTERS,
            scope: null,
        });
    });

    it('names a scope from the URL even when it is planned', () => {
        render({
            filters: {
                ...FILTERS,
                scope: { kind: EntryKind.Chapter, number: 0 },
            },
        });

        expect(textOf(trigger('Search in'))).toContain('پیش از کاشت');
    });

    it('filters by kind of text', () => {
        const props = render();

        choose('Kind of text', 'Quote');

        expect(props.onFiltersChange).toHaveBeenCalledWith({
            ...FILTERS,
            kind: BlockKind.Quote,
        });
    });

    it('moves through the results with the arrow keys and opens one with Enter', () => {
        const props = render();

        expect(results()[0]?.getAttribute('aria-selected')).toBe('true');
        press(searchBox(), 'ArrowDown');
        expect(results()[1]?.getAttribute('aria-selected')).toBe('true');
        expect(searchBox()?.getAttribute('aria-activedescendant')).toBe(
            results()[1]?.id,
        );
        press(searchBox(), 'ArrowDown');
        expect(results()[1]?.getAttribute('aria-selected')).toBe('true');
        press(searchBox(), 'Enter');

        expect(props.onOpen).toHaveBeenCalledWith(
            `/book?page=11&q=${encodeURIComponent('باغچه')}`,
        );
    });

    it('opens no result of an earlier word while the search is catching up', () => {
        const props = render({ isPending: true });

        press(searchBox(), 'Enter');

        expect(props.onOpen).not.toHaveBeenCalled();
    });

    it('says when nothing matches and resets narrowing filters', () => {
        const props = render({
            filters: {
                ...FILTERS,
                kind: BlockKind.Quote,
                mode: MatchMode.Exact,
                scope: { kind: EntryKind.Note, number: 1 },
            },
            outcome: { hits: [], page: 1, total: 0 },
        });

        expect(textOf(document.body)).toContain('Nothing found');
        searchBox()?.blur();
        click(button('Reset filters'));
        expect(props.onFiltersChange).toHaveBeenCalledWith(FILTERS);
        expect(document.activeElement).toBe(searchBox());
    });

    it('shows the shape of results while the book is loading', () => {
        render({ isLoading: true, isReady: false, outcome: null });

        expect(document.body.querySelector('[aria-busy]')).not.toBeNull();
        expect(textOf(document.body)).not.toContain('Search is not ready');
    });

    it('invites a search while the book is loading', () => {
        render({
            filters: { ...FILTERS, query: '' },
            isLoading: true,
            isReady: false,
            outcome: null,
        });

        expect(textOf(document.body)).toContain(
            'Search every word of the book',
        );
    });

    it('says when the book has nothing to search', () => {
        render({ isReady: false, outcome: null });

        expect(textOf(document.body)).toContain(
            'Search becomes available after the next update',
        );
    });
});
