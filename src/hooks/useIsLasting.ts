'use client';

import { useEffect, useState } from 'react';

export function useIsLasting(isTrue: boolean, forMs: number): boolean {
    const [isLasting, setIsLasting] = useState(false);
    useEffect(() => {
        if (!isTrue) return;
        const timer = setTimeout(() => {
            setIsLasting(true);
        }, forMs);
        return () => {
            clearTimeout(timer);
            setIsLasting(false);
        };
    }, [forMs, isTrue]);
    return isTrue && isLasting;
}
