'use client';

import { useSyncExternalStore } from 'react';

export interface FullscreenHandle {
    readonly isFullscreen: boolean;
    readonly isSupported: boolean;
    readonly toggle: () => void;
}

export function useFullscreen(): FullscreenHandle {
    const isFullscreen = useSyncExternalStore(
        subscribeToFullscreen,
        isPageFullscreen,
        isOff,
    );
    const isSupported = useSyncExternalStore(
        subscribeToFullscreen,
        isFullscreenEnabled,
        isOff,
    );
    return { isFullscreen, isSupported, toggle: toggleFullscreen };
}

function ignoreRefusal(): void {
    return;
}

function isFullscreenEnabled(): boolean {
    return document.fullscreenEnabled;
}

function isOff(): boolean {
    return false;
}

function isPageFullscreen(): boolean {
    return Boolean(document.fullscreenElement);
}

function subscribeToFullscreen(onChange: () => void): () => void {
    document.addEventListener('fullscreenchange', onChange);
    return () => {
        document.removeEventListener('fullscreenchange', onChange);
    };
}

function toggleFullscreen(): void {
    const request = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
    void request.catch(ignoreRefusal);
}
