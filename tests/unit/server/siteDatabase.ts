import { sql } from 'drizzle-orm';
import { expect, vi } from 'vitest';

import {
    bookFiles,
    bookRevisions,
    researchDocuments,
} from '~/server/db/schema';

import {
    type SampleDatabase,
    type SampleQueries,
    startEmptyDatabase,
} from '../../stubs/sampleBook';

type Transaction = Parameters<Parameters<SampleQueries['transaction']>[0]>[0];

export const DATABASE_TIMEOUT_MS = 180_000;

export async function emptyTables(queries: SampleQueries): Promise<void> {
    await queries.execute(
        sql`truncate ${bookFiles}, ${bookRevisions}, ${researchDocuments}`,
    );
}

export async function startSiteDatabase(): Promise<SampleDatabase> {
    const ambient = process.env.DATABASE_URL;
    const database = await startEmptyDatabase();
    vi.stubGlobal('databaseConnection', undefined);
    vi.stubGlobal('bookBuildQueue', undefined);
    vi.resetModules();
    return {
        ...database,
        stop: async () => {
            await globalThis.databaseConnection?.end();
            vi.unstubAllGlobals();
            vi.resetModules();
            process.env.DATABASE_URL = ambient;
            await database.stop();
        },
    };
}

export async function whileSomeoneElse<T>(
    queries: SampleQueries,
    change: (transaction: Transaction) => PromiseLike<unknown>,
    work: () => Promise<T>,
): Promise<T> {
    const { waiting } = await queries.transaction(async (transaction) => {
        await change(transaction);
        const started = work();
        await untilSomeoneWaits(queries);
        return { waiting: started };
    });
    return waiting;
}

async function untilSomeoneWaits(queries: SampleQueries): Promise<void> {
    await vi.waitFor(async () => {
        const waiting = await queries.execute(
            sql`select pid from pg_stat_activity where wait_event_type = 'Lock'`,
        );
        expect(waiting).not.toHaveLength(0);
    });
}
