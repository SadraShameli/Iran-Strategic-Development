'use client';

import { createContext, type ReactNode, useEffect, useState } from 'react';

import {
    SnapshotClient,
    type VisibilitySource,
} from '~/components/snapshot/SnapshotClient';

const SNAPSHOT_URL = '/api/book/snapshot';
const POLL_WHILE_BUILDING_MS = 1000;
const POLL_WHILE_IDLE_MS = 5000;

const documentVisibility: VisibilitySource = {
    isHidden: () => document.visibilityState === 'hidden',
    onChange: (listener) => {
        document.addEventListener('visibilitychange', listener);
        return () => {
            document.removeEventListener('visibilitychange', listener);
        };
    },
};

export const SnapshotContext = createContext<null | SnapshotClient>(null);

export function SnapshotProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [client] = useState(
        () =>
            new SnapshotClient({
                buildingIntervalMs: POLL_WHILE_BUILDING_MS,
                fetch: (input, init) => fetch(input, init),
                idleIntervalMs: POLL_WHILE_IDLE_MS,
                url: SNAPSHOT_URL,
                visibility: documentVisibility,
            }),
    );

    useEffect(() => {
        client.start();
        return () => {
            client.stop();
        };
    }, [client]);

    return <SnapshotContext value={client}>{children}</SnapshotContext>;
}
