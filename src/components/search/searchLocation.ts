import type { BookScope } from '~/lib/book/editing/bookStructure';
import type { SearchHit } from '~/lib/book/search/BookSearch';

import { bookHref } from '~/components/book/bookLocation';
import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind, EntryKind } from '~/lib/book/snapshot';

enum SearchParam {
    Chapter = 'chapter',
    Kind = 'kind',
    Mode = 'mode',
    Note = 'note',
    Query = 'q',
}

const SEARCH_PATH = '/search';

export interface SearchFilters {
    readonly kind: BlockKind | null;
    readonly mode: MatchMode;
    readonly query: string;
    readonly scope: BookScope | null;
}

interface ParamReader {
    get(name: string): null | string;
}

const MODES = new Set<string>(Object.values(MatchMode));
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

export function isMatchMode(value: null | string): value is MatchMode {
    return value !== null && MODES.has(value);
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
    return {
        kind: isBlockKind(kind) ? kind : null,
        mode: isMatchMode(mode) ? mode : MatchMode.Substring,
        query: params.get(SearchParam.Query)?.trim() ?? '',
        scope: scopeOf(params),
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

export function searchHref(filters: Partial<SearchFilters>): string {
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
