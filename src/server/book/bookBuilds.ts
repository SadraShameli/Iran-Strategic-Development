import 'server-only';

import type { BuildInfo } from '~/lib/book/snapshot';
import { BookBuilder } from '~/server/book/BookBuilder';
import { BuildQueue } from '~/server/book/BuildQueue';
import { asNobody, captureError, FaultPlace } from '~/server/captureError';

declare global {
    var bookBuildQueue: BuildQueue | undefined;
    var bookFreshnessCheckedAt: number | undefined;
}

const CHECK_INTERVAL_MS = 5000;

export function buildInBackground(): void {
    void reported(requestBuild);
}

export function buildWhenOutdated(): void {
    const now = Date.now();
    const checkedAt = globalThis.bookFreshnessCheckedAt ?? 0;
    if (queue().isBusy || now - checkedAt < CHECK_INTERVAL_MS) return;
    Object.assign(globalThis, { bookFreshnessCheckedAt: now });
    void reported(async () => {
        const builder = await BookBuilder.open();
        if (!(await builder.hasTriedCurrentText())) await requestBuild();
    });
}

export function isBookBuilding(): boolean {
    return queue().isBusy;
}

export function requestBuild(): Promise<BuildInfo> {
    return queue().request(() =>
        asNobody(async () => {
            const builder = await BookBuilder.open();
            return builder.build();
        }),
    );
}

function queue(): BuildQueue {
    const bookBuildQueue = globalThis.bookBuildQueue ?? new BuildQueue();
    Object.assign(globalThis, { bookBuildQueue });
    return bookBuildQueue;
}

async function reported(work: () => Promise<unknown>): Promise<void> {
    try {
        await work();
    } catch (error) {
        await asNobody(() => {
            captureError(error, FaultPlace.Book, 'The book could not be built');
        });
    }
}
