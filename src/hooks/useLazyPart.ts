'use client';

import { useEffect, useSyncExternalStore } from 'react';

import {
    type LazyPart,
    type LoadedPart,
    LOADING_PART,
} from '~/lib/request/LazyPart';

const IDLE_AFTER_MS = 2000;

export function useIdleLoad<T>(part: LazyPart<T>): void {
    useEffect(() => {
        const load = (): void => {
            void part.load();
        };
        if (typeof requestIdleCallback === 'undefined') {
            const timer = setTimeout(load, IDLE_AFTER_MS);
            return () => {
                clearTimeout(timer);
            };
        }
        const request = requestIdleCallback(load);
        return () => {
            cancelIdleCallback(request);
        };
    }, [part]);
}

export function useLazyPart<T>(part: LazyPart<T>): LoadedPart<T> {
    useEffect(() => {
        void part.load();
    }, [part]);
    return useSyncExternalStore(
        part.subscribe,
        part.getCurrent,
        () => LOADING_PART,
    );
}
