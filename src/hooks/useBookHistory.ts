'use client';

import { type RefCallback, useCallback, useEffect, useRef } from 'react';

import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';

import { BookParam, pageHref } from '~/components/book/bookLocation';
import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { historyState, historyTarget } from '~/lib/history/historyEntry';

export type BookHistoryViewer = Pick<
    PdfViewerController,
    'location' | 'onJump' | 'show'
>;

const SAVE_DELAY_MS = 300;

export function useBookHistory(
    viewer: BookHistoryViewer | null,
    isReady: boolean,
): RefCallback<HTMLElement> {
    const restored = useRef<BookHistoryViewer | null>(null);

    useEffect(() => {
        if (!viewer) return;
        return viewer.onJump((from) => {
            const to = viewer.location();
            const { href } = globalThis.location;
            globalThis.history.replaceState(
                historyState(from),
                '',
                pageHref(href, from.page),
            );
            globalThis.history.pushState(
                historyState(to),
                '',
                pageHref(href, to.page),
            );
        });
    }, [viewer]);

    useEffect(() => {
        if (!viewer) return;
        const { pathname } = globalThis.location;
        const onPopState = (event: PopStateEvent) => {
            if (globalThis.location.pathname !== pathname) return;
            const target = historyTarget(event.state) ?? pageOf();
            if (target) viewer.show(target);
        };
        globalThis.addEventListener('popstate', onPopState);
        return () => {
            globalThis.removeEventListener('popstate', onPopState);
        };
    }, [viewer]);

    const scrollRef = useCallback<RefCallback<HTMLElement>>(
        (element) => {
            if (!viewer || !element) return;
            const { pathname } = globalThis.location;
            let timer: ReturnType<typeof setTimeout> | undefined;
            const save = () => {
                clearTimeout(timer);
                timer = setTimeout(() => {
                    if (globalThis.location.pathname !== pathname) return;
                    globalThis.history.replaceState(
                        historyState(viewer.location()),
                        '',
                    );
                }, SAVE_DELAY_MS);
            };
            element.addEventListener('scroll', save, {
                capture: true,
                passive: true,
            });
            return () => {
                clearTimeout(timer);
                element.removeEventListener('scroll', save, { capture: true });
            };
        },
        [viewer],
    );

    useEffect(() => {
        if (!viewer || !isReady || restored.current === viewer) return;
        restored.current = viewer;
        const target = historyTarget(globalThis.history.state);
        if (target?.page === viewer.location().page) viewer.show(target);
    }, [isReady, viewer]);

    return scrollRef;
}

function pageOf(): null | { readonly page: number } {
    const page = parseWholeNumber(
        new URL(globalThis.location.href).searchParams.get(BookParam.Page),
    );
    return page !== null && page > 0 ? { page } : null;
}
