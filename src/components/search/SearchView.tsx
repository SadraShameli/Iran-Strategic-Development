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
import { NoBookYet } from '~/components/snapshot/NoBookYet';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useKeptPlace } from '~/hooks/useKeptPlace';
import { useSnapshot } from '~/hooks/useSnapshot';
import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import { hasNoBook } from '~/lib/book/newBook';
import { EntryKind } from '~/lib/book/snapshot';
import { replaceAddress } from '~/lib/history/historyEntry';
import { localizedPath } from '~/lib/i18n/localePath';
import { useRouter } from '~/lib/i18n/navigation';
import { KeptPlace } from '~/lib/scroll/keptPlace';

const DEBOUNCE_MS = 120;
const NO_STRUCTURE: readonly BookNode[] = [];

export function SearchView() {
    const params = useSearchParams();
    const router = useRouter();
    const locale = useLocale();
    const { snapshot, status } = useSnapshot();
    const searcher = useSearcher();
    const [filters, setFilters] = useState(() => parseSearchParams(params));
    const debounced = useDebouncedValue(filters, DEBOUNCE_MS);
    const written = useRef<null | string>(null);
    const structure = useMemo(
        () => (snapshot ? bookStructure(snapshot) : NO_STRUCTURE),
        [snapshot],
    );

    const outcome = useMemo(() => {
        const request = requestOf(debounced);
        return searcher && request.query ? searcher.search(request) : null;
    }, [debounced, searcher]);

    useEffect(() => {
        const href = searchHref(debounced);
        if (href === written.current) return;
        const address = localizedPath(href, locale);
        written.current = href;
        if (
            `${globalThis.location.pathname}${globalThis.location.search}` ===
            address
        )
            return;
        replaceAddress(address, { forget: KeptPlace.BookSearch });
    }, [debounced, locale]);

    useEffect(() => {
        const next = parseSearchParams(params);
        const href = searchHref(next);
        if (href === written.current) return;
        written.current = href;
        setFilters(next);
    }, [params]);

    useKeptPlace({
        attribute: 'data-hit',
        content: outcome ? searchHref(debounced) : null,
        name: KeptPlace.BookSearch,
        scroller: null,
    });

    if (!snapshot && status !== SnapshotStatus.Loading) {
        return <SnapshotEmptyState status={status} />;
    }

    if (snapshot && hasNoBook(snapshot)) return <NoBookYet />;

    return (
        <SearchResults
            filters={filters}
            isLoading={!snapshot}
            isPending={filters !== debounced}
            isReady={searcher !== null}
            onFiltersChange={setFilters}
            onOpen={(href) => {
                router.push(href);
            }}
            outcome={outcome}
            pageSize={debounced.size}
            structure={structure}
        />
    );
}

function requestOf(filters: SearchFilters): ScopedSearchRequest {
    const { scope } = filters;
    return {
        ...(scope?.kind === EntryKind.Chapter && { chapter: scope.number }),
        ...(scope?.kind === EntryKind.Note && { note: scope.number }),
        ...(filters.kind && { kind: filters.kind }),
        limit: filters.size,
        mode: filters.mode,
        order: filters.order,
        page: filters.page,
        query: filters.query.trim(),
    };
}
