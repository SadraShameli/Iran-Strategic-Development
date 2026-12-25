'use client';

import { createContext, type ReactNode, use, useMemo } from 'react';

import {
    createSearcher,
    type Searcher,
} from '~/components/search/createSearcher';
import { useSnapshot } from '~/hooks/useSnapshot';

const SearcherContext = createContext<null | Searcher>(null);

export function SearcherProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const { snapshot } = useSnapshot();
    const searcher = useMemo(
        () =>
            snapshot && snapshot.blocks.length > 0
                ? createSearcher(snapshot)
                : null,
        [snapshot],
    );
    return <SearcherContext value={searcher}>{children}</SearcherContext>;
}

export function useSearcher(): null | Searcher {
    return use(SearcherContext);
}
