'use client';

import { useCallback, useMemo, useRef } from 'react';

export interface ReturnFocus {
    readonly handlers: ReturnFocusHandlers;
    readonly remember: (opener?: Element) => void;
    readonly restore: (event: Event) => void;
}

interface ReturnFocusHandlers {
    readonly onCloseAutoFocus: (event: Event) => void;
    readonly onOpenAutoFocus: () => void;
}

export function useReturnFocus(whenGone?: string): ReturnFocus {
    const opener = useRef<Element | null>(null);
    const remember = useCallback((element?: Element) => {
        opener.current = element ?? document.activeElement;
    }, []);
    const restore = useCallback(
        (event: Event) => {
            event.preventDefault();
            const target =
                whenGone !== undefined && opener.current?.isConnected === false
                    ? document.querySelector(whenGone)
                    : opener.current;
            if (target instanceof HTMLElement) target.focus();
            opener.current = null;
        },
        [whenGone],
    );
    const handlers = useMemo(
        () => ({
            onCloseAutoFocus: restore,
            onOpenAutoFocus: () => {
                remember();
            },
        }),
        [remember, restore],
    );
    return { handlers, remember, restore };
}
