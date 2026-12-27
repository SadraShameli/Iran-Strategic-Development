'use client';

import { useEffect, useEffectEvent } from 'react';

const holders = new Set<() => boolean>();

export function hasUnsavedWork(): boolean {
    return holders.values().some((isUnsaved) => isUnsaved());
}

export function useUnsavedWork(isUnsaved: () => boolean): void {
    const ask = useEffectEvent(isUnsaved);
    useEffect(() => {
        const holder = () => ask();
        holders.add(holder);
        return () => {
            holders.delete(holder);
        };
    }, []);
}
