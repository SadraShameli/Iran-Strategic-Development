import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    mount,
    type Mounted,
    press,
    textOf,
    type,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import type { SearchFilters } from '~/components/search/searchLocation';
import { SearchPaletteDialog } from '~/components/search/SearchPaletteDialog';
import {
    SearchResults,
    type SearchResultsProps,
} from '~/components/search/SearchResults';
import { SearchView } from '~/components/search/SearchView';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { type SearchHit, SearchOrder } from '~/lib/book/search/BookSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind, EntryKind } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';

const navigation = vi.hoisted(() => ({
    params: new URLSearchParams(),
    router: { push: vi.fn(), replace: vi.fn() },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => navigation.router,
    useSearchParams: () => navigation.params,
}));

const HIT: SearchHit = {
    blockId: 'c6-b2',
    chapter: 6,
    kind: BlockKind.Quote,
    matchCount: 1,
    note: null,
    pages: { end: 13, start: 12 },
    score: 0.5,
    snippet: [{ match: true, text: 'آینده' }],
};

const FILTERS: SearchFilters = {
    kind: null,
    mode: MatchMode.Substring,
    order: SearchOrder.BestMatch,
    page: 1,
    query: 'آینده',
    scope: null,
    size: 25,
};

const structure = bookStructure(sampleSnapshot());

function box(): HTMLInputElement | null {
    return document.body.querySelector('input[role="combobox"]');
}

function items(): string[] {
    return [...document.body.querySelectorAll('[cmdk-item]')].map((item) =>
        textOf(item),
    );
}

function paletteInput(): HTMLInputElement | null {
    return document.body.querySelector('[cmdk-input]');
}

async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
    });
}

describe('the book search in Persian', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.restoreAllMocks();
    });

    function palette(total = 0) {
        const onNavigate = vi.fn();
        const hits = total > 0 ? [HIT] : [];
        view = mount(
            <SearchPaletteDialog
                isOpen
                onCloseAutoFocus={vi.fn()}
                onNavigate={onNavigate}
                onOpenChange={vi.fn()}
                pageCount={60}
                searcher={{ search: () => ({ hits, page: 1, total }) }}
                status={SnapshotStatus.Ready}
                structure={structure}
            />,
            Locale.Persian,
        );
        return onNavigate;
    }

    function results(overrides: Partial<SearchResultsProps> = {}): void {
        view = mount(
            <SearchResults
                filters={FILTERS}
                isLoading={false}
                isPending={false}
                isReady
                onFiltersChange={vi.fn()}
                onOpen={vi.fn()}
                outcome={{ hits: [HIT], page: 1, total: 1 }}
                pageSize={25}
                structure={structure}
                {...overrides}
            />,
            Locale.Persian,
        );
    }

    it.each(['37', '۳۷'])('goes to page %s', async (typed) => {
        const onNavigate = palette();

        type(paletteInput(), typed);
        await settle();

        expect(items()).toEqual(['رفتن به صفحه ۳۷']);
        press(paletteInput(), 'Enter');
        expect(onNavigate).toHaveBeenCalledWith('/book?page=37');
    });

    it('finds a chapter by its Persian label and counts the results', async () => {
        const onNavigate = palette(1234);

        type(paletteInput(), 'فصل ششم');
        await settle();

        expect(items()[0]).toContain('پشت‌بام سبز شهر');
        expect(items()[0]).toContain('۶');
        expect(items().at(-1)).toBe('دیدن همه ۱٬۲۳۴ نتیجه');
        press(paletteInput(), 'Enter');
        expect(onNavigate).toHaveBeenCalledWith('/book?chapter=6');
    });

    it('says how many pages the book has for a number that is too high', async () => {
        palette();

        type(paletteInput(), '۹۹۹۹');
        await settle();

        expect(textOf(document.body)).toContain('موردی پیدا نشد');
        expect(textOf(document.body)).toContain('کتاب ۶۰ صفحه دارد.');
    });

    it('labels the match modes, the kind of text and the count', () => {
        results();

        expect(
            document.body.querySelector('button[aria-label="واژه کامل"]'),
        ).not.toBeNull();
        expect(textOf(document.body)).toContain('۱ نتیجه');
        expect(
            textOf(document.body.querySelector('[role="option"]')),
        ).toContain('نقل‌قول');
    });

    it('formats a long count and an unknown scope', () => {
        results({
            filters: {
                ...FILTERS,
                scope: { kind: EntryKind.Chapter, number: 42 },
            },
            outcome: { hits: [HIT], page: 1, total: 1234 },
        });

        expect(textOf(document.body)).toContain('۱٬۲۳۴ نتیجه');
        expect(
            textOf(
                document.body.querySelector('button[aria-label="جست‌وجو در"]'),
            ),
        ).toBe('فصل ۴۲');
    });

    it('lets an empty box follow the page and a typed query follow itself', () => {
        results();
        expect(box()?.getAttribute('dir')).toBe('auto');
        view?.unmount();

        results({
            filters: { ...FILTERS, query: '' },
            outcome: null,
        });
        expect(box()?.hasAttribute('dir')).toBe(false);
    });

    it.each([
        [Locale.English, '/en/search'],
        [Locale.Persian, '/search'],
    ])('keeps the language of the address (%s)', async (locale, path) => {
        const replaceState = vi
            .spyOn(globalThis.history, 'replaceState')
            .mockReturnValue();
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <SearchView />
            </WithSnapshot>,
            locale,
        );

        type(box(), 'abc');
        await settle();

        expect(replaceState).toHaveBeenLastCalledWith(
            null,
            '',
            `${path}?q=abc`,
        );
    });
});
