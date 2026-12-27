'use client';

import { useEffect, useEffectEvent } from 'react';

interface Work {
    readonly isKept: () => boolean;
    readonly isUnsaved: () => boolean;
}

const works = new Set<Work>();

export function hasUnkeptWork(): boolean {
    return [...works].some((work) => work.isUnsaved() && !work.isKept());
}

export function hasUnsavedWork(): boolean {
    return [...works].some((work) => work.isUnsaved());
}

export function useUnsavedWork(
    isUnsaved: () => boolean,
    isKeptAsDraft = () => false,
): void {
    const askUnsaved = useEffectEvent(isUnsaved);
    const askKept = useEffectEvent(isKeptAsDraft);
    useEffect(() => {
        const work = {
            isKept: () => askKept(),
            isUnsaved: () => askUnsaved(),
        };
        works.add(work);
        return () => {
            works.delete(work);
        };
    }, []);
}
