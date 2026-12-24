'use client';

import { useSyncExternalStore } from 'react';

import { isApplePlatform } from '~/components/book/viewer/shortcuts';
import { subscribeNever } from '~/hooks/subscribeNever';

export function useIsApplePlatform(): boolean {
    return useSyncExternalStore(
        subscribeNever,
        isBrowserOnApple,
        isServerOnApple,
    );
}

function isBrowserOnApple(): boolean {
    return isApplePlatform(navigator.platform);
}

function isServerOnApple(): boolean {
    return true;
}
