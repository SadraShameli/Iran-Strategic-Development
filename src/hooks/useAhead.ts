'use client';

import { useEffect } from 'react';

import type { LazyPart } from '~/lib/request/LazyPart';

import { whenQuiet } from '~/lib/request/whenQuiet';

const PRESSED = 'a, button, tr, [role="option"]';

export function useAhead<T>(part: LazyPart<T>): void {
    useEffect(() => {
        const begun = new AbortController();
        const { signal } = begun;
        const begin = (): void => {
            begun.abort();
            void part.load();
        };
        const comeNear = ({ target }: Event): void => {
            if (target instanceof Element && target.closest(PRESSED)) begin();
        };
        signal.addEventListener('abort', whenQuiet(begin), { once: true });
        document.addEventListener('pointerover', comeNear, {
            passive: true,
            signal,
        });
        document.addEventListener('focusin', comeNear, { signal });
        return () => {
            begun.abort();
        };
    }, [part]);
}
