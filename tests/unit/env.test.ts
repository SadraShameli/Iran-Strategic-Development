import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, it } from 'vitest';

const run = promisify(execFile);

const ENV_MODULE = path.join(import.meta.dirname, '../../src/env.js');
const PRINT_SETTINGS = `const { env } = await import(${JSON.stringify(ENV_MODULE)}); console.log(JSON.stringify(env));`;
const LOCAL = 'http://localhost:3000';
const SITE = 'https://book.example.org';
const PLAIN_HTTP = SITE.replace('https:', 'http:');
const PROCESS_TIMEOUT_MS = 30_000;
const REFUSAL = 'Invalid environment variables';

async function addressWith(settings: Record<string, string>): Promise<unknown> {
    const settled = await settingsWith(settings);
    return settled.BETTER_AUTH_URL;
}

async function settingsWith(
    settings: Record<string, string>,
): Promise<Record<string, unknown>> {
    const { stdout } = await run(
        process.execPath,
        ['--input-type=module', '--eval', PRINT_SETTINGS],
        {
            env: {
                BETTER_AUTH_SECRET: 'x'.repeat(32),
                DATABASE_URL: 'postgresql://postgres@localhost/book',
                NODE_ENV: 'production',
                ...settings,
            },
        },
    );
    return JSON.parse(stdout) as Record<string, unknown>;
}

describe('the settings in production', { timeout: PROCESS_TIMEOUT_MS }, () => {
    it.each([SITE, LOCAL])('accept the address %s', async (address) => {
        await expect(addressWith({ BETTER_AUTH_URL: address })).resolves.toBe(
            address,
        );
    });

    it.each(['', 'book.example.org', PLAIN_HTTP, `${SITE}/fa`, `${SITE}?x=1`])(
        'refuse the address %j',
        async (address) => {
            await expect(
                addressWith({ BETTER_AUTH_URL: address }),
            ).rejects.toThrow(REFUSAL);
        },
    );

    it.each(['', 'book', 'localhost'])(
        'refuse the database address %j',
        async (address) => {
            await expect(
                settingsWith({ BETTER_AUTH_URL: SITE, DATABASE_URL: address }),
            ).rejects.toThrow(REFUSAL);
        },
    );

    it('run without the contact form, and treat an empty setting as none', async () => {
        const settled = await settingsWith({
            BETTER_AUTH_URL: SITE,
            CONTACT_FROM: '',
            RESEND_API_KEY: '',
        });

        expect(settled).not.toHaveProperty('CONTACT_FROM');
        expect(settled).not.toHaveProperty('RESEND_API_KEY');
        await expect(
            settingsWith({
                BETTER_AUTH_URL: SITE,
                CONTACT_FROM: 'Site <site@example.org>',
                RESEND_API_KEY: 'key',
            }),
        ).resolves.toMatchObject({
            CONTACT_FROM: 'Site <site@example.org>',
            RESEND_API_KEY: 'key',
        });
    });

    it('refuse a short secret', async () => {
        await expect(
            addressWith({ BETTER_AUTH_SECRET: 'short', BETTER_AUTH_URL: SITE }),
        ).rejects.toThrow(REFUSAL);
    });
});

it(
    'needs no secret in development',
    { timeout: PROCESS_TIMEOUT_MS },
    async () => {
        await expect(
            settingsWith({ BETTER_AUTH_SECRET: '', NODE_ENV: 'development' }),
        ).resolves.not.toHaveProperty('BETTER_AUTH_SECRET');
    },
);

it(
    'falls back to this computer in development',
    { timeout: PROCESS_TIMEOUT_MS },
    async () => {
        await expect(addressWith({ NODE_ENV: 'development' })).resolves.toBe(
            LOCAL,
        );
    },
);
