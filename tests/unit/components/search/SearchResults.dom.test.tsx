import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SearchFilters } from '~/components/search/searchLocation';
import type { SearchHit } from '~/lib/book/search/BookSearch';

import {
    SearchResults,
    type SearchResultsProps,
} from '~/components/search/SearchResults';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind, EntryKind } from '~/lib/book/snapshot';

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
    query: 'باغچه',
    scope: null,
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
            isPending: false,
            isReady: true,
            onFiltersChange: vi.fn(),
            onOpen: vi.fn(),
            onShowMore: vi.fn(),
            outcome: { hits: HITS, total: 2 },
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
        expect(textOf(chapter)).not.toContain('pp.');
        expect(textOf(chapter)).toContain('Paragraph');
        expect(chapter?.querySelector('mark')?.textContent).toBe('باغچه‌ای');
        expect(chapter?.querySelector('a')?.getAttribute('href')).toBe(
            `/book?page=12&q=${encodeURIComponent('باغچه')}`,
        );
        expect(textOf(note)).toContain('یادداشت گیاه‌شناختی');
        expect(textOf(note)).not.toContain('p. 11');
    });

    it('counts the matches and offers more when the list is cut short', () => {
        const props = render({ outcome: { hits: HITS, total: 7 } });

        expect(textOf(document.body)).toContain('Showing 2 of 7 results');
        click(button('Show more'));
        expect(props.onShowMore).toHaveBeenCalledTimes(1);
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

        click(trigger('Scope'));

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

        expect(textOf(trigger('Scope'))).toContain('پشت‌بام سبز شهر');
        choose('Scope', 'از خاک شهر');
        choose('Scope', 'All of the book');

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

        expect(textOf(trigger('Scope'))).toContain('پیش از کاشت');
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

    it('says when nothing matches and resets narrowing filters', () => {
        const props = render({
            filters: {
                ...FILTERS,
                kind: BlockKind.Quote,
                mode: MatchMode.Exact,
                scope: { kind: EntryKind.Note, number: 1 },
            },
            outcome: { hits: [], total: 0 },
        });

        expect(textOf(document.body)).toContain('No matches for “باغچه”');
        click(button('Reset filters'));
        expect(props.onFiltersChange).toHaveBeenCalledWith(FILTERS);
    });

    it('says when search is not ready yet', () => {
        render({ isReady: false, outcome: null });

        expect(textOf(document.body)).toContain(
            'Search becomes available after the next update',
        );
    });
});
