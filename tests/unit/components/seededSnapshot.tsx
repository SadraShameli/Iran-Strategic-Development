import type { ReactNode } from 'react';

import { act } from 'react';

import {
    SnapshotClient,
    SnapshotStatus,
} from '~/components/snapshot/SnapshotClient';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';
import { type BookSnapshot } from '~/lib/book/snapshot';

const NEVER_HIDDEN = {
    isHidden: () => false,
    onChange: () => stopNothing,
};

export async function controlledSnapshotClient(first: BookSnapshot): Promise<{
    readonly client: SnapshotClient;
    readonly publish: (next: BookSnapshot) => Promise<void>;
}> {
    const shown = { snapshot: first };
    const client = new SnapshotClient({
        fetch: () => Promise.resolve(Response.json(shown.snapshot)),
        intervalMs: 3_600_000,
        url: '/api/book/snapshot',
        visibility: NEVER_HIDDEN,
    });
    await act(async () => {
        client.start();
        while (client.getState().status !== SnapshotStatus.Ready) {
            await new Promise((resolve) => setTimeout(resolve, 0));
        }
    });
    return {
        client,
        publish: async (next) => {
            shown.snapshot = next;
            await act(async () => {
                await client.refresh();
            });
        },
    };
}

export async function seededSnapshotClient(
    snapshot: BookSnapshot,
): Promise<SnapshotClient> {
    const client = new SnapshotClient({
        fetch: () => Promise.resolve(Response.json(snapshot)),
        intervalMs: 3_600_000,
        url: '/api/book/snapshot',
        visibility: NEVER_HIDDEN,
    });
    await act(async () => {
        client.start();
        while (client.getState().status !== SnapshotStatus.Ready) {
            await new Promise((resolve) => setTimeout(resolve, 0));
        }
    });
    client.stop();
    return client;
}

export function WithSnapshot({
    children,
    client,
}: Readonly<{ children: ReactNode; client: SnapshotClient }>) {
    return <SnapshotContext value={client}>{children}</SnapshotContext>;
}

function stopNothing(): void {
    return;
}
