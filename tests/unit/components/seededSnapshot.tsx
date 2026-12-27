import type { ReactNode } from 'react';

import { act } from 'react';

import {
    SnapshotClient,
    SnapshotStatus,
} from '~/components/snapshot/SnapshotClient';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';
import {
    type BookSnapshot,
    BUILDING_HEADER,
    ORDER_HEADER,
} from '~/lib/book/snapshot';

const NEVER_HIDDEN = {
    isHidden: () => false,
    onChange: () => stopNothing,
};

export async function controlledSnapshotClient(first: BookSnapshot): Promise<{
    readonly client: SnapshotClient;
    readonly publish: (next: BookSnapshot, stored?: string) => Promise<void>;
    readonly store: (sha: string) => void;
}> {
    const server = { snapshot: first, stored: first.manifestSha };
    const client = new SnapshotClient({
        buildingIntervalMs: 3_600_000,
        fetch: () =>
            Promise.resolve(
                Response.json(server.snapshot, {
                    headers: orderHeader(server.stored),
                }),
            ),
        idleIntervalMs: 3_600_000,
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
        publish: async (next, stored = next.manifestSha) => {
            server.snapshot = next;
            server.stored = stored;
            await act(async () => {
                await client.refresh();
            });
        },
        store: (sha) => {
            server.stored = sha;
        },
    };
}

export async function seededSnapshotClient(
    snapshot: BookSnapshot,
    isBuilding = false,
): Promise<SnapshotClient> {
    const client = new SnapshotClient({
        buildingIntervalMs: 3_600_000,
        fetch: () =>
            Promise.resolve(
                Response.json(snapshot, {
                    headers: {
                        ...orderHeader(snapshot.manifestSha),
                        [BUILDING_HEADER]: String(isBuilding),
                    },
                }),
            ),
        idleIntervalMs: 3_600_000,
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

function orderHeader(stored: string | undefined): Record<string, string> {
    return stored === undefined ? {} : { [ORDER_HEADER]: stored };
}

function stopNothing(): void {
    return;
}
