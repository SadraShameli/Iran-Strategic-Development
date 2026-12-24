'use client';

import { useCallback, useEffect, useState } from 'react';

export enum LoadStatus {
    Idle = 'idle',
    Loading = 'loading',
    Ready = 'ready',
    Missing = 'missing',
    Failed = 'failed',
}

export interface Loaded<T> {
    readonly data: null | T;
    readonly isSignedOut: boolean;
    readonly reload: () => void;
    readonly status: LoadStatus;
}

interface Settled<T> {
    readonly attempt: number;
    readonly data: null | T;
    readonly isSignedOut: boolean;
    readonly status: LoadStatus;
    readonly url: string;
}

const NOT_FOUND = 404;
const UNAUTHORIZED = 401;

export function useResearchJson<T>(
    url: null | string,
    parse: (body: unknown) => null | T,
): Loaded<T> {
    const [attempt, setAttempt] = useState(0);
    const [settled, setSettled] = useState<null | Settled<T>>(null);
    const reload = useCallback(() => {
        setAttempt((current) => current + 1);
    }, []);

    useEffect(() => {
        if (url === null) return;
        const request = new AbortController();
        const settle = (
            data: null | T,
            status: LoadStatus,
            isSignedOut = false,
        ): void => {
            if (!request.signal.aborted)
                setSettled({ attempt, data, isSignedOut, status, url });
        };
        const load = async (): Promise<void> => {
            try {
                const response = await fetch(url, {
                    headers: { Accept: 'application/json' },
                    signal: request.signal,
                });
                if (response.status === NOT_FOUND) {
                    settle(null, LoadStatus.Missing);
                    return;
                }
                if (response.status === UNAUTHORIZED) {
                    settle(null, LoadStatus.Failed, true);
                    return;
                }
                const data = response.ok ? parse(await response.json()) : null;
                settle(
                    data,
                    data === null ? LoadStatus.Failed : LoadStatus.Ready,
                );
            } catch {
                settle(null, LoadStatus.Failed);
            }
        };
        void load();
        return () => {
            request.abort();
        };
    }, [attempt, parse, url]);

    const isSettled = settled?.url === url && settled.attempt === attempt;
    if (isSettled) {
        const { data, isSignedOut, status } = settled;
        return { data, isSignedOut, reload, status };
    }
    return {
        data: url === null ? null : (settled?.data ?? null),
        isSignedOut: false,
        reload,
        status: url === null ? LoadStatus.Idle : LoadStatus.Loading,
    };
}
