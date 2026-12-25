'use client';

import { useMemo } from 'react';

import type { ResearchSearchResult } from '~/lib/book/research/researchSearch';
import type { MatchMode } from '~/lib/book/search/PersianPattern';

import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { type Reloadable, useLoaded } from '~/hooks/useLoaded';
import { parseSearchResponse } from '~/lib/book/research/researchSchemas';
import { readJson } from '~/lib/request/readJson';

export type ResearchSearchState = Reloadable<ResearchSearchResult> & {
    readonly isPending: boolean;
    readonly settled: SettledSearch;
};

export interface SettledSearch {
    readonly mode: MatchMode;
    readonly query: string;
}

const SEARCH_URL = '/api/research/search';
const DEBOUNCE_MS = 200;

export function searchArchive(
    { mode, query }: SettledSearch,
    signal: AbortSignal,
    more: Readonly<Record<string, string>> = {},
): Promise<null | ResearchSearchResult> {
    const params = new URLSearchParams({ ...more, mode, q: query });
    return readJson(
        `${SEARCH_URL}?${params.toString()}`,
        parseSearchResponse,
        signal,
    );
}

export function useResearchSearch(
    query: string,
    mode: MatchMode,
): ResearchSearchState {
    const trimmed = query.trim();
    const wanted = useMemo(() => ({ mode, query: trimmed }), [mode, trimmed]);
    const settled = useDebouncedValue(wanted, DEBOUNCE_MS);
    const load = useMemo(
        () =>
            settled.query === ''
                ? null
                : (signal: AbortSignal) => searchArchive(settled, signal),
        [settled],
    );
    return {
        ...useLoaded(load),
        isPending: settled.query !== trimmed || settled.mode !== mode,
        settled,
    };
}
