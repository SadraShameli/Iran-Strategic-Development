'use client';

import {
    use,
    useEffect,
    useEffectEvent,
    useRef,
    useSyncExternalStore,
} from 'react';

import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';
import { subscribeNever } from '~/hooks/subscribeNever';

const LOGGED_IN: ReadonlySet<null | SnapshotStatus> = new Set([
    SnapshotStatus.Missing,
    SnapshotStatus.Ready,
]);

export function useEndedLogin(
    isEnded: boolean,
    onReturn: () => void,
): { readonly isToldByTheBar: boolean } {
    const client = use(SnapshotContext);
    const status = useSyncExternalStore(
        client?.subscribe ?? subscribeNever,
        () => client?.getState().status ?? null,
        () => null,
    );
    const isToldByTheBar = isEnded && status === SnapshotStatus.SignedOut;
    const told = useRef(false);
    const goOn = useEffectEvent(onReturn);

    useEffect(() => {
        if (isEnded) void client?.refresh();
    }, [client, isEnded]);

    useEffect(() => {
        if (isToldByTheBar) {
            told.current = true;
        } else if (told.current && LOGGED_IN.has(status)) {
            told.current = false;
            goOn();
        }
    }, [isToldByTheBar, status]);

    return { isToldByTheBar };
}
