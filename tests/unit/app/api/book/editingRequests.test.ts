import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { crossSiteRefusal as CrossSiteRefusal } from '~/app/api/book/_editing/requests';

const SITE = 'https://book.example.org';
const JSON_TYPE = { 'content-type': 'application/json' };

const loaded: { refusal?: typeof CrossSiteRefusal } = {};

function crossSiteRefusal(sent: Request): null | Response {
    if (loaded.refusal === undefined) throw new Error('nothing is loaded');
    return loaded.refusal(sent);
}

async function loadFor(mode: string): Promise<void> {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', mode);
    vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32));
    vi.stubEnv('BETTER_AUTH_URL', SITE);
    const requests = await import('~/app/api/book/_editing/requests');
    loaded.refusal = requests.crossSiteRefusal;
    vi.unstubAllEnvs();
}

function request(
    headers: Record<string, string>,
    url = 'http://localhost/api/book/structure',
): Request {
    return new Request(url, {
        body: new TextEncoder().encode('{}'),
        headers,
        method: 'POST',
    });
}

function statusOf(
    headers: Record<string, string>,
    url?: string,
): null | number {
    return crossSiteRefusal(request(headers, url))?.status ?? null;
}

describe('in development', () => {
    beforeAll(() => loadFor('development'));

    afterAll(() => {
        vi.resetModules();
    });

    describe('crossSiteRefusal and the content type', () => {
        it.each([
            ['no content type', {}],
            ['an empty content type', { 'content-type': '' }],
            ['plain text', { 'content-type': 'text/plain' }],
            ['a form', { 'content-type': 'application/x-www-form-urlencoded' }],
            [
                'a multipart form',
                { 'content-type': 'multipart/form-data; boundary=x' },
            ],
            [
                'another JSON-like type',
                { 'content-type': 'application/json-patch+json' },
            ],
        ])('refuses %s with 415', (_, headers) => {
            expect(statusOf(headers)).toBe(415);
        });

        it.each([
            ['JSON', JSON_TYPE],
            [
                'JSON with a charset, in any letter case',
                { 'content-type': 'Application/JSON; charset=utf-8' },
            ],
        ])('accepts %s', (_, headers) => {
            expect(statusOf(headers)).toBeNull();
        });

        it('explains the refusal in a sentence the page can show', async () => {
            const refusal = crossSiteRefusal(
                request({ 'content-type': 'text/plain' }),
            );

            expect(await refusal?.json()).toEqual({
                error: 'Send the request as JSON, with Content-Type: application/json.',
            });
            expect(refusal?.headers.get('cache-control')).toBe('no-store');
        });
    });

    describe('crossSiteRefusal and Sec-Fetch-Site', () => {
        it.each(['cross-site', 'same-site', 'something-new'])(
            'refuses %s with 403',
            (site) => {
                expect(statusOf({ ...JSON_TYPE, 'sec-fetch-site': site })).toBe(
                    403,
                );
            },
        );

        it.each(['same-origin', 'none', 'Same-Origin'])(
            'accepts %s',
            (site) => {
                expect(
                    statusOf({ ...JSON_TYPE, 'sec-fetch-site': site }),
                ).toBeNull();
            },
        );

        it('explains the refusal in a sentence the page can show', async () => {
            const refusal = crossSiteRefusal(
                request({ ...JSON_TYPE, 'sec-fetch-site': 'cross-site' }),
            );

            expect(await refusal?.json()).toEqual({
                error: 'Only the dashboard itself can change the book.',
            });
            expect(refusal?.headers.get('cache-control')).toBe('no-store');
        });
    });

    describe('crossSiteRefusal and Origin', () => {
        it.each([
            ['another site', 'localhost:3000', 'https://evil.example'],
            ['another port', 'localhost:3000', 'http://localhost:5173'],
            [
                'another loopback name',
                '127.0.0.1:3000',
                'http://localhost:3000',
            ],
            ['an opaque origin', 'localhost:3000', 'null'],
            ['an origin that is not a URL', 'localhost:3000', 'localhost'],
            [
                'a host that is not this computer, even from itself',
                'evil.example:3000',
                'https://evil.example:3000',
            ],
            [
                'a Host header that is not a host',
                '[::1:3000',
                'http://[::1]:3000',
            ],
        ])('refuses %s with 403', (_, host, origin) => {
            expect(statusOf({ ...JSON_TYPE, host, origin })).toBe(403);
        });

        it.each([
            ['localhost', 'localhost:3000', 'http://localhost:3000'],
            ['127.0.0.1', '127.0.0.1:3000', 'http://127.0.0.1:3000'],
            ['[::1]', '[::1]:3000', 'http://[::1]:3000'],
            ['any letter case', 'LOCALHOST:3000', 'http://localhost:3000'],
        ])('accepts %s from itself', (_, host, origin) => {
            expect(statusOf({ ...JSON_TYPE, host, origin })).toBeNull();
        });

        it('takes its own host from the URL when the request has no Host header', () => {
            const url = 'http://localhost:3000/api/book/structure';

            expect([
                statusOf(
                    { ...JSON_TYPE, origin: 'http://localhost:3000' },
                    url,
                ),
                statusOf(
                    { ...JSON_TYPE, origin: 'https://evil.example:3000' },
                    url,
                ),
            ]).toEqual([null, 403]);
        });

        it('lets a request without Origin or Sec-Fetch-Site through, as tools send it', () => {
            expect(statusOf(JSON_TYPE)).toBeNull();
        });
    });
});

describe('crossSiteRefusal and Origin on the hosted site', () => {
    beforeAll(() => loadFor('production'));

    afterAll(() => {
        vi.resetModules();
    });

    it('accepts only the address of the site, also behind a proxy that changes the host', () => {
        expect(
            [
                SITE,
                'https://evil.example',
                SITE.replace('https:', 'http:'),
                'http://localhost:3000',
                'null',
            ].map((origin) =>
                statusOf({ ...JSON_TYPE, host: 'web:3000', origin }),
            ),
        ).toEqual([null, 403, 403, 403, 403]);
    });
});
