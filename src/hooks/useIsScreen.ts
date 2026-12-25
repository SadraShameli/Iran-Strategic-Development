import { useCallback, useSyncExternalStore } from 'react';

export function useIsScreen(query: string): boolean {
    const subscribe = useCallback(
        (listener: () => void) => {
            const media = globalThis.matchMedia(query);
            media.addEventListener('change', listener);
            return () => {
                media.removeEventListener('change', listener);
            };
        },
        [query],
    );
    return useSyncExternalStore(
        subscribe,
        () => globalThis.matchMedia(query).matches,
        isNeverMatching,
    );
}

function isNeverMatching(): boolean {
    return false;
}
