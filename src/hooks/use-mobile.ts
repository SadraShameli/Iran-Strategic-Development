import { useSyncExternalStore } from 'react';

const NARROW_SCREEN = '(max-width: 767px)';

export function useIsMobile(): boolean {
    return useSyncExternalStore(subscribe, isNarrow, isNeverNarrow);
}

function isNarrow(): boolean {
    return globalThis.matchMedia(NARROW_SCREEN).matches;
}

function isNeverNarrow(): boolean {
    return false;
}

function subscribe(listener: () => void): () => void {
    const screen = globalThis.matchMedia(NARROW_SCREEN);
    screen.addEventListener('change', listener);
    return () => {
        screen.removeEventListener('change', listener);
    };
}
