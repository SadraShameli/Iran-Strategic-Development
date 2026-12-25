import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import postgres from 'postgres';

import { repositoryRoot } from './isolation';

const run = promisify(execFile);

export const MEMBER = {
    email: 'reader@example.org',
    name: 'Reader',
    password: 'a long enough password',
} as const;

export const CONTENT_VARIABLE = 'E2E_CONTENT_FOLDER';
export const DATABASE_VARIABLE = 'E2E_DATABASE_URL';

const CLI = ['--conditions', 'react-server', './src/cli/index.ts'];
const PROGRAMS = path.join(repositoryRoot, 'node_modules', '.bin');

export async function addMember(databaseUrl: string): Promise<void> {
    const adding = run(
        'bun',
        [
            ...CLI,
            'accounts',
            'add',
            '--email',
            MEMBER.email,
            '--name',
            MEMBER.name,
        ],
        optionsFor(databaseUrl),
    );
    adding.child.stdin?.end(`${MEMBER.password}\n`);
    await adding;
}

export async function endEveryLogin(): Promise<void> {
    const database = postgres(requiredSetting(DATABASE_VARIABLE), { max: 1 });
    try {
        await database`update "session" set expires_at = '2000-01-01'`;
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

export async function migrateDatabase(databaseUrl: string): Promise<void> {
    await run(
        path.join(PROGRAMS, 'drizzle-kit'),
        ['migrate'],
        optionsFor(databaseUrl),
    );
}

export function requiredSetting(name: string): string {
    const value = process.env[name];
    if (value === undefined || value === '') {
        throw new Error(`${name} is set by the setup of the browser tests.`);
    }
    return value;
}

export async function restoreSample(): Promise<void> {
    await importSample(
        requiredSetting(DATABASE_VARIABLE),
        requiredSetting(CONTENT_VARIABLE),
    );
}

export function siteEnvironment(databaseUrl: string): NodeJS.ProcessEnv {
    return {
        ...process.env,
        BETTER_AUTH_SECRET: 'a secret that only the browser tests use',
        BOOK_ROOT: '',
        CONTACT_FROM: '',
        DATABASE_URL: databaseUrl,
        RESEND_API_KEY: '',
    };
}

function optionsFor(databaseUrl: string) {
    return { cwd: repositoryRoot, env: siteEnvironment(databaseUrl) };
}
