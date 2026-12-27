import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { dsnAt } from '~tests/stubs/ReportReceiver';

import {
    E2E_DIST_DIR,
    READING_SITE,
    RELEASE,
    REPORTS_PORT,
    repositoryRoot,
} from './isolation';
import { siteEnvironment } from './sampleSite';

const NEXT_ENV = path.join(repositoryRoot, 'next-env.d.ts');
const UNUSED_DATABASE = 'postgresql://build@localhost/build';

const original = await readNextEnv();
try {
    const build = spawn('bun', ['run', 'build'], {
        cwd: repositoryRoot,
        env: {
            ...siteEnvironment(UNUSED_DATABASE),
            BETTER_AUTH_URL: READING_SITE.address,
            NEXT_DIST_DIR: E2E_DIST_DIR,
            NEXT_PUBLIC_SENTRY_DSN: dsnAt(REPORTS_PORT),
            NODE_ENV: 'production',
            SENTRY_AUTH_TOKEN: '',
            SENTRY_RELEASE: RELEASE,
        },
        stdio: 'inherit',
    });
    await once(build, 'exit');
    process.exitCode = build.exitCode ?? 1;
} finally {
    if (original !== null) await writeFile(NEXT_ENV, original);
}

async function readNextEnv(): Promise<null | string> {
    try {
        const text = await readFile(NEXT_ENV, 'utf8');
        return text.replaceAll(`./${E2E_DIST_DIR}/`, './.next/');
    } catch {
        return null;
    }
}
