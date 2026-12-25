'use client';

import { useCallback, useEffect, useEffectEvent, useRef } from 'react';

import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';

import { historyTarget } from '~/lib/history/historyEntry';

export type AddressPageViewer = Pick<PdfViewerController, 'getState' | 'show'>;

export function useAddressPage(
    viewer: AddressPageViewer | null,
    page: null | number,
    onFollow: (page: number) => void,
): (page: number) => void {
    const written = useRef<null | number>(null);

    const follow = useEffectEvent(
        (target: AddressPageViewer, asked: number) => {
            const isOwnChange =
                asked === written.current ||
                asked === historyTarget(globalThis.history.state)?.page;
            if (isOwnChange || target.getState().page === asked) return;
            target.show({ page: asked });
            onFollow(asked);
        },
    );

    useEffect(() => {
        if (viewer && page !== null) follow(viewer, page);
    }, [page, viewer]);

    return useCallback((own) => {
        written.current = own;
    }, []);
}
