import { useCallback, useSyncExternalStore } from 'react';

export function useElementSize<Size>(
    element: HTMLElement | null,
    read: (element: HTMLElement) => Size,
    unknown: Size,
): Size {
    const subscribe = useCallback(
        (listener: () => void) => {
            if (element === null) return doNothing;
            const sizes = new ResizeObserver(listener);
            sizes.observe(element);
            return () => {
                sizes.disconnect();
            };
        },
        [element],
    );
    return useSyncExternalStore(
        subscribe,
        () => (element === null ? unknown : read(element)),
        () => unknown,
    );
}

function doNothing(): void {
    return;
}
