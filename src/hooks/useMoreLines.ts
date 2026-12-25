'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type {
    ResearchHit,
    ResearchMatches,
} from '~/lib/book/research/researchSearch';

import { useFailureToast } from '~/hooks/useFailureToast';
import { searchArchive, type SettledSearch } from '~/hooks/useResearchSearch';

export interface MoreLines {
    readonly hitsOf: (group: ResearchMatches) => readonly ResearchHit[];
    readonly load: (group: ResearchMatches) => void;
    readonly loadingId: null | string;
}

interface Extra {
    readonly hits: ReadonlyMap<string, readonly ResearchHit[]>;
    readonly search: SettledSearch;
}

const LINES_PER_REQUEST = 50;
const NO_HITS: ReadonlyMap<string, readonly ResearchHit[]> = new Map();

export function useMoreLines(search: SettledSearch): MoreLines {
    const showFailure = useFailureToast();
    const [extra, setExtra] = useState<Extra>({ hits: NO_HITS, search });
    const [loadingId, setLoadingId] = useState<null | string>(null);
    const request = useRef<AbortController | null>(null);
    const hits = extra.search === search ? extra.hits : NO_HITS;

    useEffect(
        () => () => {
            request.current?.abort();
            setLoadingId(null);
        },
        [search],
    );

    const hitsOf = useCallback(
        (group: ResearchMatches) => [
            ...group.hits,
            ...(hits.get(group.id) ?? []),
        ],
        [hits],
    );

    const load = (group: ResearchMatches): void => {
        if (loadingId !== null) return;
        const current = new AbortController();
        request.current = current;
        setLoadingId(group.id);
        const run = async (): Promise<void> => {
            try {
                const found = await searchArchive(search, current.signal, {
                    after: String(hitsOf(group).at(-1)?.line ?? 0),
                    id: group.id,
                    limit: String(LINES_PER_REQUEST),
                });
                if (current.signal.aborted) return;
                const added = (found?.documents ?? []).flatMap(
                    (one) => one.hits,
                );
                setExtra({
                    hits: new Map(hits).set(group.id, [
                        ...(hits.get(group.id) ?? []),
                        ...added,
                    ]),
                    search,
                });
                setLoadingId(null);
            } catch (error) {
                if (current.signal.aborted) return;
                setLoadingId(null);
                showFailure(error);
            }
        };
        void run();
    };

    return { hitsOf, load, loadingId };
}
