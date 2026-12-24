import { useMemo, useSyncExternalStore } from 'react';
import { vi } from 'vitest';

const listeners = new Set<() => void>();
const watch: { stop: () => void } = { stop: vi.fn<() => void>() };

export const push = vi.fn<(href: string) => void>();

export function goTo(search: string): void {
    globalThis.history.replaceState(null, '', `/${search}`);
}

export function useRouter() {
    return { push };
}

export function useSearchParams(): URLSearchParams {
    const search = useSyncExternalStore(subscribe, currentSearch);
    return useMemo(() => new URLSearchParams(search), [search]);
}

function currentSearch(): string {
    return globalThis.location.search;
}

function subscribe(listener: () => void): () => void {
    if (listeners.size === 0) watch.stop = watchAddress();
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) watch.stop();
    };
}

function watchAddress(): () => void {
    const { history } = globalThis;
    const replaceState = history.replaceState.bind(history);
    const spy = vi
        .spyOn(history, 'replaceState')
        .mockImplementation((...change) => {
            replaceState(...change);
            for (const listener of listeners) listener();
        });
    return () => {
        spy.mockRestore();
    };
}
