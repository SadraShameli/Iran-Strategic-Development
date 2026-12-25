'use client';

import { useEffect, useState } from 'react';

export const EVERY_FEW_SECONDS = 5000;
export const EVERY_MINUTE = 60_000;

export function useNow(intervalMs: number): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => {
            setNow(Date.now());
        }, intervalMs);
        return () => {
            clearInterval(timer);
        };
    }, [intervalMs]);
    return now;
}
