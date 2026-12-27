'use client';

import {
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { failureOf, type RequestFailure } from '~/lib/request/requestFailure';

export enum LoadState {
    Failed = 'failed',
    Loading = 'loading',
    Missing = 'missing',
    Ready = 'ready',
}

export type Reloadable<T> = Loaded<T> & { readonly reload: () => void };

type Load<T> = (signal: AbortSignal) => Promise<null | T>;

type Loaded<T> =
    | { readonly failure: RequestFailure; readonly state: LoadState.Failed }
    | { readonly state: LoadState.Loading }
    | { readonly state: LoadState.Missing }
    | { readonly state: LoadState.Ready; readonly value: T };

interface Asked<T> {
    readonly attempt: number;
    readonly load: Load<T> | null;
}

interface Settled<T> {
    readonly attempt: number;
    readonly load: Load<T>;
    readonly loaded: Loaded<T>;
}

const LOADING = { state: LoadState.Loading } as const;

export function useLoaded<T>(load: Load<T> | null): Reloadable<T> {
    const [settled, setSettled] = useState<null | Settled<T>>(null);
    const [attempt, setAttempt] = useState(0);
    const asked = useRef<Asked<T> | null>(null);
    const reload = useCallback(() => {
        setAttempt((current) => current + 1);
    }, []);

    const isCurrent =
        settled !== null &&
        (load === null ||
            (settled.load === load && settled.attempt === attempt));
    const hasAnswer = useEffectEvent(
        () => isCurrent && settled.loaded.state !== LoadState.Failed,
    );

    useEffect(() => {
        const before = asked.current;
        asked.current = { attempt, load };
        const isSame = before?.load === load && before.attempt === attempt;
        if (!load || (isSame && hasAnswer())) return;
        const request = new AbortController();
        const settle = (loaded: Loaded<T>): void => {
            if (!request.signal.aborted) setSettled({ attempt, load, loaded });
        };
        const run = async (): Promise<void> => {
            try {
                const value = await load(request.signal);
                settle(
                    value === null
                        ? { state: LoadState.Missing }
                        : { state: LoadState.Ready, value },
                );
            } catch (error) {
                settle({ failure: failureOf(error), state: LoadState.Failed });
            }
        };
        setSettled(null);
        void run();
        return () => {
            request.abort();
        };
    }, [attempt, load]);

    return { ...(isCurrent ? settled.loaded : LOADING), reload };
}
