'use client';

import { useMemo } from 'react';

import type { TimedSearchResult } from '~/lib/book/research/researchSchemas';
import type { MatchMode } from '~/lib/book/search/PersianPattern';

import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { type Loaded, useResearchJson } from '~/hooks/useResearchJson';
import { parseSearchResponse } from '~/lib/book/research/researchSchemas';

export interface ResearchSearchState extends Loaded<TimedSearchResult> {
    readonly isPending: boolean;
    readonly settled: SettledSearch;
}

export interface SettledSearch {
    readonly mode: MatchMode;
    readonly query: string;
}

const SEARCH_URL = '/api/research/search';
const DEBOUNCE_MS = 200;
const RESULT_LIMIT = 200;

export function useResearchSearch(
    query: string,
    mode: MatchMode,
): ResearchSearchState {
    const trimmed = query.trim();
    const wanted = useMemo(() => ({ mode, query: trimmed }), [mode, trimmed]);
    const settled = useDebouncedValue(wanted, DEBOUNCE_MS);
    const loaded = useResearchJson(searchUrl(settled), parseSearchResponse);
    return {
        ...loaded,
        isPending: settled.query !== trimmed || settled.mode !== mode,
        settled,
    };
}

function searchUrl({ mode, query }: SettledSearch): null | string {
    if (query === '') return null;
    const params = new URLSearchParams({
        limit: String(RESULT_LIMIT),
        mode,
        q: query,
    });
    return `${SEARCH_URL}?${params.toString()}`;
}
