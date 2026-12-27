'use client';

import { useEffect, useSyncExternalStore } from 'react';

import {
    type LazyPart,
    type LoadedPart,
    LOADING_PART,
} from '~/lib/request/LazyPart';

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
