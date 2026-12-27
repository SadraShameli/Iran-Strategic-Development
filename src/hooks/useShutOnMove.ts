'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import { onMove } from '~/lib/i18n/moving';

interface Opening {
    readonly defaultOpen?: boolean | undefined;
    readonly onOpenChange?: ((isOpen: boolean) => void) | undefined;
    readonly open?: boolean | undefined;
}

export function useShutOnMove({
    defaultOpen = false,
    onOpenChange,
    open,
}: Opening) {
    const [isOpenByItself, setIsOpenByItself] = useState(defaultOpen);
    const isOpen = open ?? isOpenByItself;
    const change = (next: boolean) => {
        setIsOpenByItself(next);
        onOpenChange?.(next);
    };
    const shut = useEffectEvent(() => {
        if (isOpen) change(false);
    });
    useEffect(() => {
        if (!isOpen) return;
        const { pathname } = globalThis.location;
        const stop = onMove(() => {
            shut();
        });
        return () => {
            stop();
            if (globalThis.location.pathname !== pathname) shut();
        };
    }, [isOpen]);
    return { onOpenChange: change, open: isOpen };
}
