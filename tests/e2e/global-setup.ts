import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { readNextEnv, restoreNextEnv } from './isolation';
import { writeContentFolder } from './sampleArchive';
import {
    addMember,
    CONTENT_VARIABLE,
    DATABASE_VARIABLE,
    importSample,
    migrateDatabase,
} from './sampleSite';
import { SiteServer } from './siteServer';

type Cleanup = () => Promise<void>;

export default async function globalSetup(): Promise<Cleanup> {
    const cleanups: Cleanup[] = [];
    const cleanUp = async (): Promise<void> => {
        for (const undo of cleanups.toReversed()) await undo();
    };
    try {
        const nextEnv = await readNextEnv();
        cleanups.push(() => restoreNextEnv(nextEnv));
        const output = await mkdtemp(path.join(tmpdir(), 'book-e2e-'));
        cleanups.push(() => rm(output, { force: true, recursive: true }));
        const database = await ThrowawayPostgres.start();
        cleanups.push(() => database.stop());
        const content = path.join(output, 'content');
        await Promise.all([
            writeContentFolder(content),
            migrateDatabase(database.url),
        ]);
        await importSample(database.url, content);
        await addMember(database.url);
        const server = await SiteServer.start(database.url, output);
        cleanups.push(() => server.stop());
        process.env[CONTENT_VARIABLE] = content;
        process.env[DATABASE_VARIABLE] = database.url;
        return cleanUp;
    } catch (error) {
        await cleanUp();
        throw error;
    }
}
