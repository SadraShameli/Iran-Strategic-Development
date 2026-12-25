import { LONGEST_QUERY } from '~/lib/book/search/searchQuery';

export interface TableSort {
    readonly columnId: string;
    readonly isDescending: boolean;
}

export interface TableView {
    readonly filters: Readonly<Record<string, string>>;
    readonly page: number;
    readonly query: string;
    readonly size: number;
    readonly sort: null | TableSort;
}

export const PAGE_SIZES: readonly number[] = [10, 25, 50, 100];

const PAGER_LENGTH = 5;
const SHORT_PAGER_LENGTH = 3;
const DESCENDING = '-';
const WHOLE_NUMBER = /^[1-9]\d{0,5}$/u;

export function carryTableView(
    href: string,
    scope: string,
    from: URLSearchParams,
): string {
    const [path = '', search = ''] = href.split('?', 2);
    const params = new URLSearchParams(from);
    for (const name of from.keys()) {
        if (!name.startsWith(`${scope}-`)) params.delete(name);
    }
    const kept = [search, params.toString()].filter((part) => part !== '');
    return kept.length === 0 ? path : `${path}?${kept.join('&')}`;
}

export function isNarrowed(view: TableView): boolean {
    return view.query !== '' || Object.keys(view.filters).length > 0;
}

export function nextSort(
    sort: null | TableSort,
    columnId: string,
    isLargestFirst: boolean,
): null | TableSort {
    if (sort?.columnId !== columnId) {
        return { columnId, isDescending: isLargestFirst };
    }
    return sort.isDescending === isLargestFirst
        ? { columnId, isDescending: !isLargestFirst }
        : null;
}

export function pageCount(total: number, size: number): number {
    return Math.max(1, Math.ceil(total / size));
}

export function pagerNumbers(
    page: number,
    pages: number,
    isShort: boolean,
): number[] {
    const longest = isShort ? SHORT_PAGER_LENGTH : PAGER_LENGTH;
    const length = Math.min(longest, pages);
    const centred = page - Math.floor(longest / 2);
    const first = Math.max(1, Math.min(centred, pages - length + 1));
    return Array.from({ length }, (_, index) => first + index);
}

export function parseTableView(
    params: URLSearchParams,
    scope: string,
    defaultSize: number,
): TableView {
    const names = namesOf(scope);
    const size = wholeNumber(params.get(names.size));
    const sort = params.get(names.sort) ?? '';
    const columnId = sort.startsWith(DESCENDING) ? sort.slice(1) : sort;
    return {
        filters: Object.fromEntries(
            [...params].flatMap(([name, value]) =>
                value !== '' && name.startsWith(names.filter)
                    ? [[name.slice(names.filter.length), value]]
                    : [],
            ),
        ),
        page: wholeNumber(params.get(names.page)) ?? 1,
        query: Array.from(params.get(names.query)?.trim() ?? '')
            .slice(0, LONGEST_QUERY)
            .join(''),
        size: size !== null && PAGE_SIZES.includes(size) ? size : defaultSize,
        sort:
            columnId === ''
                ? null
                : { columnId, isDescending: sort.startsWith(DESCENDING) },
    };
}

export function writeTableView(
    view: TableView,
    base: URLSearchParams,
    scope: string,
    defaultSize: number,
): URLSearchParams {
    const names = namesOf(scope);
    const params = new URLSearchParams(base);
    for (const name of base.keys()) {
        if (name.startsWith(`${scope}-`)) params.delete(name);
    }
    if (view.query !== '') params.set(names.query, view.query);
    for (const [id, value] of Object.entries(view.filters)) {
        params.set(`${names.filter}${id}`, value);
    }
    if (view.sort !== null) {
        const direction = view.sort.isDescending ? DESCENDING : '';
        params.set(names.sort, `${direction}${view.sort.columnId}`);
    }
    if (view.size !== defaultSize) params.set(names.size, String(view.size));
    if (view.page > 1) params.set(names.page, String(view.page));
    return params;
}

function namesOf(scope: string) {
    return {
        filter: `${scope}-is-`,
        page: `${scope}-page`,
        query: `${scope}-q`,
        size: `${scope}-size`,
        sort: `${scope}-sort`,
    };
}

function wholeNumber(value: null | string): null | number {
    return value !== null && WHOLE_NUMBER.test(value) ? Number(value) : null;
}
