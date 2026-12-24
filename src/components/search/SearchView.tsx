'use client';

import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { ScopedSearchRequest } from '~/components/search/createSearcher';

import { useSearcher } from '~/components/search/SearcherProvider';
import {
    parseSearchParams,
    type SearchFilters,
    searchHref,
} from '~/components/search/searchLocation';
import { SearchResults } from '~/components/search/SearchResults';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useSnapshot } from '~/hooks/useSnapshot';
import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import { EntryKind } from '~/lib/book/snapshot';
import { localizedPath } from '~/lib/i18n/localePath';
import { useRouter } from '~/lib/i18n/navigation';

const PAGE_SIZE = 100;
const DEBOUNCE_MS = 120;
const NO_STRUCTURE: readonly BookNode[] = [];

export function SearchView() {
    const params = useSearchParams();
    const router = useRouter();
    const locale = useLocale();
    const { snapshot, status } = useSnapshot();
    const searcher = useSearcher();
    const [filters, setFilters] = useState(() => parseSearchParams(params));
    const [limit, setLimit] = useState(PAGE_SIZE);
    const debounced = useDebouncedValue(filters, DEBOUNCE_MS);
    const written = useRef<null | string>(null);
    const structure = useMemo(
        () => (snapshot ? bookStructure(snapshot) : NO_STRUCTURE),
        [snapshot],
    );

    const outcome = useMemo(() => {
        const request = requestOf(debounced, limit);
        return searcher && request.query ? searcher.search(request) : null;
    }, [debounced, limit, searcher]);

    useEffect(() => {
        const href = searchHref(debounced);
        const address = localizedPath(href, locale);
        written.current = href;
        if (
            `${globalThis.location.pathname}${globalThis.location.search}` ===
            address
        )
            return;
        globalThis.history.replaceState(null, '', address);
    }, [debounced, locale]);

    useEffect(() => {
        const next = parseSearchParams(params);
        const href = searchHref(next);
        if (href === written.current) return;
        written.current = href;
        setFilters(next);
        setLimit(PAGE_SIZE);
    }, [params]);

    if (!snapshot && status !== SnapshotStatus.Loading) {
        return <SnapshotEmptyState status={status} />;
    }

    return (
        <SearchResults
            filters={filters}
            isPending={filters !== debounced}
            isReady={searcher !== null}
            onFiltersChange={(next) => {
                setFilters(next);
                setLimit(PAGE_SIZE);
            }}
            onOpen={(href) => {
                router.push(href);
            }}
            onShowMore={() => {
                setLimit((current) => current + PAGE_SIZE);
            }}
            outcome={outcome}
            structure={structure}
        />
    );
}

function requestOf(filters: SearchFilters, limit: number): ScopedSearchRequest {
    const { scope } = filters;
    return {
        ...(scope?.kind === EntryKind.Chapter && { chapter: scope.number }),
        ...(scope?.kind === EntryKind.Note && { note: scope.number }),
        ...(filters.kind && { kind: filters.kind }),
        limit,
        mode: filters.mode,
        query: filters.query.trim(),
    };
}
