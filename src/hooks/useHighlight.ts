'use client';

import { useEffect, useState } from 'react';

import {
    type HighlightResult,
    parseHighlightResponse,
} from '~/components/book/highlights';
import { NULL_CHARACTER } from '~/lib/book/characters';

export enum HighlightStatus {
    Idle = 'idle',
    Loading = 'loading',
    Ready = 'ready',
    TooMany = 'too-many',
    Unavailable = 'unavailable',
}

export interface HighlightState {
    readonly result: HighlightResult | null;
    readonly status: HighlightStatus;
}

const HIGHLIGHT_URL = '/api/book/highlight';
const CACHE_LIMIT = 20;
const TOO_MANY_MATCHES = 422;
const IDLE: HighlightState = { result: null, status: HighlightStatus.Idle };
const TOO_MANY: HighlightState = {
    result: null,
    status: HighlightStatus.TooMany,
};
const UNAVAILABLE: HighlightState = {
    result: null,
    status: HighlightStatus.Unavailable,
};

const cache = new Map<string, HighlightState>();

export function useHighlight(
    query: null | string,
    mode: null | string,
    version: null | string,
): HighlightState {
    const search = query ? `${mode ?? ''}${NULL_CHARACTER}${query}` : null;
    const key =
        search && version ? `${version}${NULL_CHARACTER}${search}` : null;
    const [settled, setSettled] = useState<null | {
        readonly key: string;
        readonly search: string;
        readonly state: HighlightState;
    }>(null);

    useEffect(() => {
        if (!key || !query || !version || !search || cache.has(key)) return;
        const request = new AbortController();
        const load = async () => {
            try {
                const state = await requestHighlight(
                    query,
                    mode,
                    version,
                    request.signal,
                );
                remember(key, state);
                setSettled({ key, search, state });
            } catch {
                if (!request.signal.aborted) {
                    setSettled({ key, search, state: UNAVAILABLE });
                }
            }
        };
        void load();
        return () => {
            request.abort();
        };
    }, [key, mode, query, search, version]);

    if (!key) return IDLE;
    const known =
        cache.get(key) ?? (settled?.key === key ? settled.state : undefined);
    if (known !== undefined) return known;
    const stale = settled?.search === search ? settled.state.result : null;
    return { result: stale, status: HighlightStatus.Loading };
}

function remember(key: string, state: HighlightState): void {
    cache.delete(key);
    cache.set(key, state);
    if (cache.size <= CACHE_LIMIT) return;
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
}

async function requestHighlight(
    query: string,
    mode: null | string,
    version: string,
    signal: AbortSignal,
): Promise<HighlightState> {
    const params = new URLSearchParams({ q: query, version });
    if (mode) params.set('mode', mode);
    const response = await fetch(`${HIGHLIGHT_URL}?${params.toString()}`, {
        signal,
    });
    if (response.status === TOO_MANY_MATCHES) return TOO_MANY;
    const result = response.ok
        ? parseHighlightResponse(await response.json())
        : null;
    return result === null
        ? UNAVAILABLE
        : { result, status: HighlightStatus.Ready };
}
