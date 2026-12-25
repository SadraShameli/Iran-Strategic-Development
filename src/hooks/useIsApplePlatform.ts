'use client';

import { useSyncExternalStore } from 'react';

import { subscribeNever } from '~/hooks/subscribeNever';
import { isApplePlatform } from '~/lib/i18n/keyPress';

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
