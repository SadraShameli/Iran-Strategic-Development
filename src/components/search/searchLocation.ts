import type { BookScope } from '~/lib/book/editing/bookStructure';

import { bookHref } from '~/components/book/bookLocation';
import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { type SearchHit, SearchOrder } from '~/lib/book/search/BookSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { isMatchMode } from '~/lib/book/search/searchQuery';
import { BlockKind, EntryKind } from '~/lib/book/snapshot';
import { PAGE_SIZES } from '~/lib/table/tableView';

enum SearchParam {
    Chapter = 'chapter',
    Kind = 'kind',
    Mode = 'mode',
    Note = 'note',
    Order = 'order',
    Page = 'page',
    Query = 'q',
    Size = 'size',
}

const SEARCH_PATH = '/search';
const DEFAULT_SIZE = 25;

export interface SearchFilters {
    readonly kind: BlockKind | null;
    readonly mode: MatchMode;
    readonly order: SearchOrder;
    readonly page: number;
    readonly query: string;
    readonly scope: BookScope | null;
    readonly size: number;
}

interface ParamReader {
    get(name: string): null | string;
}

const ORDERS = new Set<string>(Object.values(SearchOrder));
const KINDS = new Set<string>(Object.values(BlockKind));
const SCOPE_VALUE = /^(chapter|note):(\d+)$/u;

export function hitScope(
    hit: Pick<SearchHit, 'chapter' | 'note'>,
): BookScope | null {
    if (hit.chapter !== null)
        return { kind: EntryKind.Chapter, number: hit.chapter };
    return hit.note === null
        ? null
        : { kind: EntryKind.Note, number: hit.note };
}

export function isBlockKind(value: null | string): value is BlockKind {
    return value !== null && KINDS.has(value);
}

export function isSearchOrder(value: null | string): value is SearchOrder {
    return value !== null && ORDERS.has(value);
}

export function parseScopeValue(value: string): BookScope | null {
    const match = SCOPE_VALUE.exec(value);
    if (!match) return null;
    const number = Number(match[2]);
    return match[1] === EntryKind.Chapter
        ? { kind: EntryKind.Chapter, number }
        : number > 0
          ? { kind: EntryKind.Note, number }
          : null;
}

export function parseSearchParams(params: ParamReader): SearchFilters {
    const mode = params.get(SearchParam.Mode);
    const kind = params.get(SearchParam.Kind);
    const order = params.get(SearchParam.Order);
    const size = parseWholeNumber(params.get(SearchParam.Size));
    return {
        kind: isBlockKind(kind) ? kind : null,
        mode: isMatchMode(mode) ? mode : MatchMode.Substring,
        order: isSearchOrder(order) ? order : SearchOrder.BestMatch,
        page: Math.max(1, parseWholeNumber(params.get(SearchParam.Page)) ?? 1),
        query: params.get(SearchParam.Query)?.trim() ?? '',
        scope: scopeOf(params),
        size: size !== null && PAGE_SIZES.includes(size) ? size : DEFAULT_SIZE,
    };
}

export function resultHref(
    hit: Pick<SearchHit, 'pages'>,
    query: string,
    mode: MatchMode,
): string {
    return bookHref({
        mode: mode === MatchMode.Substring ? null : mode,
        page: hit.pages.start,
        query,
    });
}

export function scopeValue(scope: BookScope): string {
    return `${scope.kind}:${String(scope.number)}`;
}

export function searchHref({
    page = 1,
    size = DEFAULT_SIZE,
    ...filters
}: Partial<SearchFilters>): string {
    const params = new URLSearchParams();
    const query = filters.query?.trim();
    if (query) params.set(SearchParam.Query, query);
    if (filters.mode && filters.mode !== MatchMode.Substring) {
        params.set(SearchParam.Mode, filters.mode);
    }
    if (filters.scope) {
        params.set(
            filters.scope.kind === EntryKind.Chapter
                ? SearchParam.Chapter
                : SearchParam.Note,
            String(filters.scope.number),
        );
    }
    if (filters.kind) params.set(SearchParam.Kind, filters.kind);
    if (filters.order && filters.order !== SearchOrder.BestMatch) {
        params.set(SearchParam.Order, filters.order);
    }
    if (page > 1) params.set(SearchParam.Page, String(page));
    if (size !== DEFAULT_SIZE) params.set(SearchParam.Size, String(size));
    const search = params.toString();
    return search ? `${SEARCH_PATH}?${search}` : SEARCH_PATH;
}

function scopeOf(params: ParamReader): BookScope | null {
    const chapter = parseWholeNumber(params.get(SearchParam.Chapter));
    if (chapter !== null) return { kind: EntryKind.Chapter, number: chapter };
    const note = parseWholeNumber(params.get(SearchParam.Note));
    return note !== null && note > 0
        ? { kind: EntryKind.Note, number: note }
        : null;
}
