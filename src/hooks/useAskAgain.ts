'use client';

import { useCallback } from 'react';

import { bookHref, parseBookRequest } from '~/components/book/bookLocation';
import { useViewerController } from '~/components/book/ViewerProvider';

export function useAskAgain(): (href: string) => void {
    const viewer = useViewerController();
    return useCallback(
        (href) => {
            const { searchParams } = new URL(globalThis.location.href);
            const shown = parseBookRequest(searchParams);
            if (shown.page === null || bookHref(shown) !== href) return;
            viewer?.askAgain(shown.page);
        },
        [viewer],
    );
}
