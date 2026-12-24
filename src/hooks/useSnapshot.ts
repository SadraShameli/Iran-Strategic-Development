'use client';

import { use, useSyncExternalStore } from 'react';

import {
    INITIAL_SNAPSHOT_STATE,
    type SnapshotState,
} from '~/components/snapshot/SnapshotClient';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';

const serverState = (): SnapshotState => INITIAL_SNAPSHOT_STATE;

export function useSnapshot(): SnapshotState {
    const client = use(SnapshotContext);
    if (!client)
        throw new Error('useSnapshot must be used inside SnapshotProvider');
    return useSyncExternalStore(client.subscribe, client.getState, serverState);
}
