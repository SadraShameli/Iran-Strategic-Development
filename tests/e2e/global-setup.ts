import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { chromium } from '@playwright/test';
import { ReportReceiver } from '~tests/stubs/ReportReceiver';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { REPORTS_PORT, type Site, SITES } from './isolation';
import { writeContentFolder } from './sampleArchive';
import {
    addMember,
    buildBook,
    CONTENT_VARIABLE,
    importSample,
    logIn,
    MEMBER,
    migrateDatabase,
    OTHER_MEMBER,
    SESSION_COOKIE,
} from './sampleSite';
import { SiteServer } from './siteServer';

type Cleanup = () => Promise<void>;

export default async function globalSetup(): Promise<Cleanup> {
    const cleanups: Cleanup[] = [];
    const cleanUp = async (): Promise<void> => {
        for (const undo of cleanups.toReversed()) await undo();
    };
    try {
        const receiver = await ReportReceiver.start(REPORTS_PORT);
        cleanups.push(() => receiver.stop());
        const output = await mkdtemp(path.join(tmpdir(), 'book-e2e-'));
        cleanups.push(() => rm(output, { force: true, recursive: true }));
        const content = path.join(output, 'content');
        await writeContentFolder(content);
        process.env[CONTENT_VARIABLE] = content;
        for (const site of SITES) {
            const database = await ThrowawayPostgres.start();
            cleanups.push(() => database.stop());
            process.env[site.databaseVariable] = database.url;
            await migrateDatabase(database.url);
            await importSample(database.url, content);
            await addMember(database.url, MEMBER);
            await addMember(database.url, OTHER_MEMBER);
            const server = await SiteServer.start(
                site,
                database.url,
                path.join(output, site.name),
            );
            cleanups.push(
                () => server.stop(),
                () => rm(site.state, { force: true }),
            );
            await keepLogin(site);
            await buildBook(site);
        }
        return cleanUp;
    } catch (error) {
        await cleanUp();
        throw error;
    }
}

async function keepLogin({ address, state }: Site): Promise<void> {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({ baseURL: address });
        await page.goto('/en/login');
        await logIn(page);
        await page.waitForURL('/en/dashboard');
        const cookies = await page.context().cookies();
        await mkdir(path.dirname(state), { recursive: true });
        await writeFile(
            state,
            JSON.stringify({
                cookies: cookies.filter(({ name }) => name === SESSION_COOKIE),
                origins: [],
            }),
        );
    } finally {
        await browser.close();
    }
}
