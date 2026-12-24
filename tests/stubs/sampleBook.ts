import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

import type { ContentImportResult } from '~/server/book/ContentImporter';

import * as schema from '~/server/db/schema';

import { ThrowawayPostgres } from './ThrowawayPostgres';

export interface SampleDatabase {
    readonly queries: SampleQueries;
    readonly stop: () => Promise<void>;
    readonly url: string;
}

export type SampleQueries = PostgresJsDatabase<typeof schema>;

export const REPOSITORY = fileURLToPath(new URL('../..', import.meta.url));

const CONTENT = path.join(REPOSITORY, 'tests', 'fixtures', 'sample-book');

export const SAMPLE_BOOK = {
    book: path.join(CONTENT, 'book'),
    content: CONTENT,
    manifest: path.join(CONTENT, 'book', 'book.yml'),
    research: path.join(CONTENT, 'research'),
    researchIndex: path.join(CONTENT, 'research', 'INDEX.md'),
} as const;

export const STALE_REFERENCE = {
    file: 'content/book/part-2/companion-plants.md',
    line: 11,
    text: 'فصل سوم',
} as const;

export const LONG_RESEARCH_IDS = [
    'rc/p01-rc01',
    'manuscripts/old-garden-draft',
] as const;

const OWNER_PORT = '5432';

export async function importContent(
    queries: SampleQueries,
    folder: string = SAMPLE_BOOK.content,
    canOverwrite = false,
): Promise<ContentImportResult> {
    const { ContentImporter } = await import('~/server/book/ContentImporter');
    return new ContentImporter(queries).run({
        canOverwrite,
        folder,
        isDryRun: false,
    });
}

export async function startEmptyDatabase(): Promise<SampleDatabase> {
    const container = await ThrowawayPostgres.start();
    const { url } = container;
    if (new URL(url).port === OWNER_PORT) {
        await container.stop();
        throw new Error('A test database never runs on the port of the owner.');
    }
    process.env.DATABASE_URL = url;
    const connection = postgres(url, { onnotice: ignoreNotice });
    const queries = drizzle(connection, { schema });
    const stop = async (): Promise<void> => {
        await connection.end();
        await container.stop();
    };
    try {
        await migrate(queries, {
            migrationsFolder: path.join(REPOSITORY, 'drizzle'),
        });
    } catch (error) {
        await stop();
        throw error;
    }
    return { queries, stop, url };
}

export async function startSampleDatabase(): Promise<SampleDatabase> {
    const database = await startEmptyDatabase();
    try {
        await importContent(database.queries);
        return database;
    } catch (error) {
        await database.stop();
        throw error;
    }
}

function ignoreNotice(): void {
    return;
}
