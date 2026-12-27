'use client';

import { use, useMemo, useSyncExternalStore } from 'react';

import {
    INITIAL_SNAPSHOT_STATE,
    type SnapshotClient,
    type SnapshotState,
} from '~/components/snapshot/SnapshotClient';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';
import { useBookLanguage } from '~/hooks/useBookLanguage';
import { shownBook } from '~/lib/i18n/shownBook';

const serverState = (): SnapshotState => INITIAL_SNAPSHOT_STATE;

export function useSnapshot(): SnapshotState {
    const client = useSnapshotClient();
    const state = useSyncExternalStore(
        client.subscribe,
        client.getState,
        serverState,
    );
    const language = useBookLanguage();
    return useMemo(
        () => ({
            ...state,
            snapshot: state.snapshot && shownBook(state.snapshot, language),
        }),
        [language, state],
    );
}

export function useSnapshotClient(): SnapshotClient {
    const client = use(SnapshotContext);
    if (!client)
        throw new Error('useSnapshot must be used inside SnapshotProvider');
    return client;
}
