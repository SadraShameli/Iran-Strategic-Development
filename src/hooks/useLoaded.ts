'use client';

import { useEffect, useState } from 'react';

import {
    failureOf,
    type RequestFailure,
} from '~/components/editor/requestFailure';

export enum LoadState {
    Failed = 'failed',
    Loading = 'loading',
    Ready = 'ready',
}

export type Loaded<T> =
    | { readonly failure: RequestFailure; readonly state: LoadState.Failed }
    | { readonly state: LoadState.Loading }
    | { readonly state: LoadState.Ready; readonly value: T };

const LOADING = { state: LoadState.Loading } as const;

export function useLoaded<T>(load: (() => Promise<T>) | null): Loaded<T> {
    const [loaded, setLoaded] = useState<Loaded<T>>(LOADING);

    useEffect(() => {
        if (!load) return;
        let isCurrent = true;
        setLoaded(LOADING);
        const run = async () => {
            try {
                const value = await load();
                if (isCurrent) setLoaded({ state: LoadState.Ready, value });
            } catch (error) {
                if (isCurrent) {
                    setLoaded({
                        failure: failureOf(error),
                        state: LoadState.Failed,
                    });
                }
            }
        };
        void run();
        return () => {
            isCurrent = false;
        };
    }, [load]);

    return loaded;
}
