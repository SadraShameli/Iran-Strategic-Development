import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { isFromOwnPages as IsFromOwnPages } from '~/server/access/ownOrigin';

const SITE = 'https://book.example.org';
const PLAIN_HTTP = SITE.replace('https:', 'http:');

async function loadFor(mode: string): Promise<typeof IsFromOwnPages> {
    vi.stubEnv('NODE_ENV', mode);
    vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32));
    vi.stubEnv('BETTER_AUTH_URL', SITE);
    const { isFromOwnPages } = await import('~/server/access/ownOrigin');
    return isFromOwnPages;
}

function requestTo(host: string): Request {
    return new Request(`http://${host}/api/book/content`, {
        headers: { host },
    });
}

beforeEach(() => {
    vi.resetModules();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
});

describe('isFromOwnPages', () => {
    it('accepts only the address of the site when it is hosted, whatever the Host header says', async () => {
        const isFromOwnPages = await loadFor('production');

        expect(
            [
                ['book.example.org', SITE],
                ['10.0.0.4:3000', SITE],
                ['evil.example', 'https://evil.example'],
                ['localhost:3000', 'http://localhost:3000'],
                ['book.example.org', PLAIN_HTTP],
                ['book.example.org', `${SITE}:8443`],
                ['book.example.org', 'null'],
            ].map(([host = '', origin = '']) =>
                isFromOwnPages(requestTo(host), origin),
            ),
        ).toEqual([true, true, false, false, false, false, false]);
    });

    it('accepts only pages of this computer in development', async () => {
        const isFromOwnPages = await loadFor('development');

        expect(
            [
                ['localhost:3000', 'http://localhost:3000'],
                ['localhost:3000', SITE],
                ['book.example.org', SITE],
            ].map(([host = '', origin = '']) =>
                isFromOwnPages(requestTo(host), origin),
            ),
        ).toEqual([true, false, false]);
    });
});
