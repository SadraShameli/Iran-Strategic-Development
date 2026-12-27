import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import {
    type BrowserContext,
    expect,
    type Page,
    request as requests,
} from '@playwright/test';
import postgres from 'postgres';

import { BuildState, MEMBER_HEADER } from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

import { repositoryRoot, type Site } from './isolation';

interface Login {
    readonly email: string;
    readonly name: string;
    readonly password: string;
}

const run = promisify(execFile);

export const MEMBER = {
    email: 'reader@example.org',
    name: 'Reader',
    password: 'a long enough password',
} as const;
export const OTHER_MEMBER = {
    email: 'gardener@example.org',
    name: 'Gardener',
    password: 'another long enough password',
} as const;

export const CONTENT_VARIABLE = 'E2E_CONTENT_FOLDER';
export const SESSION_COOKIE = 'better-auth.session_token';

const BUILD_TIMEOUT_MS = 60_000;
const CLI = ['--conditions', 'react-server', './src/cli/index.ts'];
const builtSchema = bookSnapshotSchema.pick({ build: true });

export async function addMember(
    databaseUrl: string,
    { email, name, password }: Login,
): Promise<void> {
    const adding = run(
        'bun',
        [...CLI, 'accounts', 'add', '--email', email, '--name', name],
        optionsFor(databaseUrl),
    );
    adding.child.stdin?.end(`${password}\n`);
    await adding;
}

export async function buildBook({ address, state }: Site): Promise<void> {
    const request = await requests.newContext({
        baseURL: address,
        storageState: state,
    });
    try {
        const asked = await request.get('/api/book/snapshot');
        const memberId = asked.headers()[MEMBER_HEADER.toLowerCase()] ?? '';
        const built = await request.post('/api/book/build', {
            data: {},
            headers: { [MEMBER_HEADER]: memberId },
            timeout: BUILD_TIMEOUT_MS,
        });
        expect(built.status()).toBe(200);
        const { build } = builtSchema.parse(await built.json());
        expect(build.state, JSON.stringify(build.diagnostics)).toBe(
            BuildState.Succeeded,
        );
    } finally {
        await request.dispose();
    }
}

export async function endLogin(
    context: BrowserContext,
    { databaseVariable }: Site,
): Promise<void> {
    const cookies = await context.cookies();
    const cookie = cookies.find(({ name }) => name === SESSION_COOKIE);
    const [token = ''] = decodeURIComponent(cookie?.value ?? '').split('.');
    const database = postgres(requiredSetting(databaseVariable), { max: 1 });
    try {
        const ended = await database`
            update "session" set expires_at = '2000-01-01'
            where token = ${token} returning id`;
        expect(ended, 'This browser had a login').toHaveLength(1);
    } finally {
        await database.end();
    }
}

export async function importSample(
    databaseUrl: string,
    folder: string,
): Promise<void> {
    await run(
        'bun',
        [...CLI, 'content', 'import', folder, '--yes'],
        optionsFor(databaseUrl),
    );
}

export async function logIn(
    page: Page,
    { email, password }: Pick<Login, 'email' | 'password'> = MEMBER,
): Promise<void> {
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('main form button[type="submit"]').click();
}

export async function migrateDatabase(databaseUrl: string): Promise<void> {
    await run('bun', ['./src/server/db/migrate.ts'], optionsFor(databaseUrl));
}

function requiredSetting(name: string): string {
    const value = process.env[name];
    if (value === undefined || value === '') {
        throw new Error(`${name} is set by the setup of the browser tests.`);
    }
    return value;
}

export async function restoreBook(site: Site): Promise<void> {
    await importSample(
        requiredSetting(site.databaseVariable),
        requiredSetting(CONTENT_VARIABLE),
    );
    await buildBook(site);
}

export function siteEnvironment(databaseUrl: string): NodeJS.ProcessEnv {
    return {
        ...process.env,
        BETTER_AUTH_SECRET: 'a secret that only the browser tests use',
        BOOK_ROOT: '',
        DATABASE_URL: databaseUrl,
        EMAIL_FROM: '',
        LETTERMINT_PROJECT_TOKEN: '',
    };
}

function optionsFor(databaseUrl: string) {
    return { cwd: repositoryRoot, env: siteEnvironment(databaseUrl) };
}
