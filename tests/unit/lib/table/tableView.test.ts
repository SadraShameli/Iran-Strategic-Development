import { describe, expect, it } from 'vitest';

import {
    carryTableView,
    isNarrowed,
    nextSort,
    pageCount,
    pagerNumbers,
    parseTableView,
    type TableView,
    writeTableView,
} from '~/lib/table/tableView';

const PLAIN: TableView = {
    filters: {},
    page: 1,
    query: '',
    size: 25,
    sort: null,
};

const BUSY: TableView = {
    filters: { part: '2', words: 'planned' },
    page: 3,
    query: 'نظام آموزشی',
    size: 10,
    sort: { columnId: 'words', isDescending: true },
};

function parsed(search: string): TableView {
    return parseTableView(new URLSearchParams(search), 'chapters', 25);
}

describe('table view in the address', () => {
    it('leaves the address alone while nothing is chosen', () => {
        expect(parsed('')).toEqual(PLAIN);
        expect(
            writeTableView(
                PLAIN,
                new URLSearchParams(),
                'chapters',
                25,
            ).toString(),
        ).toBe('');
    });

    it('reads back everything it writes', () => {
        const params = writeTableView(
            BUSY,
            new URLSearchParams(),
            'chapters',
            25,
        );

        expect(parsed(params.toString())).toEqual(BUSY);
    });

    it('keeps the other parameters and tables of the page', () => {
        const params = writeTableView(
            PLAIN,
            new URLSearchParams('q=x&checks-page=2&chapters-page=4'),
            'chapters',
            25,
        );

        expect(params.toString()).toBe('q=x&checks-page=2');
    });

    it('ignores a hand-written address that makes no sense', () => {
        expect(
            parsed(
                'chapters-page=-2&chapters-size=7&chapters-sort=&chapters-is-part=',
            ),
        ).toEqual(PLAIN);
        expect(parsed('chapters-page=1e9').page).toBe(1);
        expect(parsed('chapters-q=%20%20')).toEqual(PLAIN);
        const { query } = parsed(`chapters-q=${'ا'.repeat(500)}`);
        expect(Array.from(query)).toHaveLength(200);
    });

    it('moves one table along to another address', () => {
        const from = new URLSearchParams('q=old&documents-page=2&checks-q=z');

        expect(carryTableView('/research?q=new', 'documents', from)).toBe(
            '/research?q=new&documents-page=2',
        );
        expect(
            carryTableView('/research', 'documents', new URLSearchParams()),
        ).toBe('/research');
    });
});

describe('sorting and paging', () => {
    it('sorts up, then down, then back to the natural order', () => {
        const up = nextSort(null, 'title', false);
        const down = nextSort(up, 'title', false);

        expect(up).toEqual({ columnId: 'title', isDescending: false });
        expect(down).toEqual({ columnId: 'title', isDescending: true });
        expect(nextSort(down, 'title', false)).toBeNull();
        expect(nextSort(down, 'pages', false)).toEqual({
            columnId: 'pages',
            isDescending: false,
        });
    });

    it('starts a column of amounts with the largest', () => {
        const largest = nextSort(null, 'words', true);
        const smallest = nextSort(largest, 'words', true);

        expect(largest).toEqual({ columnId: 'words', isDescending: true });
        expect(smallest).toEqual({ columnId: 'words', isDescending: false });
        expect(nextSort(smallest, 'words', true)).toBeNull();
    });

    it('always has a page, also without rows', () => {
        expect([0, 1, 25, 26].map((total) => pageCount(total, 25))).toEqual([
            1, 1, 1, 2,
        ]);
    });

    it('offers up to five pages around the current one', () => {
        expect(pagerNumbers(1, 1, false)).toEqual([1]);
        expect(pagerNumbers(2, 3, false)).toEqual([1, 2, 3]);
        expect(pagerNumbers(1, 9, false)).toEqual([1, 2, 3, 4, 5]);
        expect(pagerNumbers(5, 9, false)).toEqual([3, 4, 5, 6, 7]);
        expect(pagerNumbers(9, 9, false)).toEqual([5, 6, 7, 8, 9]);
    });

    it('offers three pages where there is little room', () => {
        expect(pagerNumbers(1, 9, true)).toEqual([1, 2, 3]);
        expect(pagerNumbers(5, 9, true)).toEqual([4, 5, 6]);
        expect(pagerNumbers(9, 9, true)).toEqual([7, 8, 9]);
    });

    it('counts a search or a filter as narrowed, a sort not', () => {
        expect(isNarrowed(PLAIN)).toBe(false);
        expect(isNarrowed({ ...PLAIN, sort: BUSY.sort })).toBe(false);
        expect(isNarrowed({ ...PLAIN, query: 'x' })).toBe(true);
        expect(isNarrowed({ ...PLAIN, filters: { part: '1' } })).toBe(true);
    });
});
