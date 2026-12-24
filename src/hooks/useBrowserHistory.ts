'use client';

import { useSyncExternalStore } from 'react';

export interface BrowserHistory {
    readonly back: () => void;
    readonly canGoBack: boolean;
    readonly canGoForward: boolean;
    readonly forward: () => void;
}

export function useBrowserHistory(): BrowserHistory {
    const canGoBack = useSyncExternalStore(
        subscribe,
        canTravelBack,
        isUnknownOnServer,
    );
    const canGoForward = useSyncExternalStore(
        subscribe,
        canTravelForward,
        isUnknownOnServer,
    );
    return { back, canGoBack, canGoForward, forward };
}

function back(): void {
    globalThis.history.back();
}

function canTravelBack(): boolean {
    return !hasNavigationApi() || globalThis.navigation.canGoBack;
}

function canTravelForward(): boolean {
    return !hasNavigationApi() || globalThis.navigation.canGoForward;
}

function forward(): void {
    globalThis.history.forward();
}

function hasNavigationApi(): boolean {
    return 'navigation' in globalThis;
}

function ignore(): void {
    return;
}

function isUnknownOnServer(): boolean {
    return false;
}

function subscribe(listener: () => void): () => void {
    if (!hasNavigationApi()) return ignore;
    const afterAddressWrite = () => {
        queueMicrotask(listener);
    };
    globalThis.navigation.addEventListener(
        'currententrychange',
        afterAddressWrite,
    );
    return () => {
        globalThis.navigation.removeEventListener(
            'currententrychange',
            afterAddressWrite,
        );
    };
}
