'use client';

import { useSyncExternalStore } from 'react';

import { subscribeNever } from '~/hooks/subscribeNever';

export function useIsHydrated(): boolean {
    return useSyncExternalStore(subscribeNever, isClient, isServer);
}

function isClient(): boolean {
    return true;
}

function isServer(): boolean {
    return false;
}
