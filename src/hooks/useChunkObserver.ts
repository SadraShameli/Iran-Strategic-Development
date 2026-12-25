'use client';

import { type RefObject, useCallback, useEffect, useRef } from 'react';

const CHUNK_MARGIN = '1500px 0px';

export function useChunkObserver(
    scroller: RefObject<HTMLDivElement | null>,
    onVisible: (chunks: readonly number[]) => void,
): (element: HTMLElement | null) => (() => void) | undefined {
    const observer = useRef<IntersectionObserver | null>(null);
    const waiting = useRef(new Set<HTMLElement>());

    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined') return;
        const instance = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .map((entry) =>
                        entry.target instanceof HTMLElement
                            ? Number(entry.target.dataset.chunk)
                            : NaN,
                    )
                    .filter((chunk) => Number.isSafeInteger(chunk));
                if (visible.length > 0) onVisible(visible);
            },
            { root: scroller.current, rootMargin: CHUNK_MARGIN },
        );
        observer.current = instance;
        for (const element of waiting.current) instance.observe(element);
        return () => {
            instance.disconnect();
            observer.current = null;
        };
    }, [onVisible, scroller]);

    return useCallback((element: HTMLElement | null) => {
        if (!element) return;
        waiting.current.add(element);
        observer.current?.observe(element);
        return () => {
            waiting.current.delete(element);
            observer.current?.unobserve(element);
        };
    }, []);
}
