import { AsyncLocalStorage } from 'node:async_hooks';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('AsyncLocalStorage', AsyncLocalStorage);

const [{ NextRequest }, { config, proxy }, testing] = await Promise.all([
    import('next/server'),
    import('~/proxy'),
    import('next/experimental/testing/server'),
]);

const REFUSAL = {
    error: 'Only the dashboard itself can read the book.',
};

function call(path: string, headers: Record<string, string>): Response {
    return proxy(new NextRequest(`http://localhost:3000${path}`, { headers }));
}

function isLetThrough(response: Response): boolean {
    return response.headers.get('x-middleware-next') === '1';
}

afterEach(() => {
    vi.unstubAllEnvs();
});

afterAll(() => {
    vi.unstubAllGlobals();
});

describe('proxy matcher', () => {
    it.each([
        '/api/book',
        '/api/book/content?file=content/book/book.yml',
        '/api/book/history?file=content/book/book.yml',
        '/api/book/diff?file=content/book/book.yml&from=abcdef1',
        '/api/book/snapshot',
        '/api/book/pdf/abc',
        '/api/book/export?chapter=1',
        '/api/book/highlight?q=x',
        '/api/research/index',
        '/api/research/document?id=x',
        '/api/research/search?q=x',
        '/',
        '/en',
        '/book',
        '/en/book?page=3',
        '/nl/book?page=3',
        '/login',
    ])('runs for %s', (url) => {
        expect(testing.unstable_doesMiddlewareMatch({ config, url })).toBe(
            true,
        );
    });

    it.each([
        '/api/trpc/book.list',
        '/api/auth/session',
        '/api/contact',
        '/api/bookmarks',
        '/api/researchers',
        '/favicon.ico',
        '/_next/static/chunk.js',
    ])('never runs for %s', (url) => {
        expect(testing.unstable_doesMiddlewareMatch({ config, url })).toBe(
            false,
        );
    });
});

describe('proxy in development', () => {
    it.each([
        '/api/%62ook/content?file=content/book/book.yml',
        '/api/%72esearch/document?id=x',
    ])(
        'refuses %s from a rebound domain, however the path is encoded',
        (path) => {
            vi.stubEnv('NODE_ENV', 'development');

            expect(call(path, { host: 'evil.example:3000' }).status).toBe(403);
        },
    );

    it('refuses a rebound domain and a request from another site with 403', async () => {
        vi.stubEnv('NODE_ENV', 'development');

        const rebound = call('/api/book/content', {
            host: 'evil.example:3000',
        });
        const image = call('/api/book/export?chapter=1', {
            host: 'localhost:3000',
            'sec-fetch-site': 'cross-site',
        });

        expect([rebound.status, image.status]).toEqual([403, 403]);
        expect(await Promise.all([rebound.json(), image.json()])).toEqual([
            REFUSAL,
            REFUSAL,
        ]);
        expect(rebound.headers.get('cache-control')).toBe('no-store');
    });

    it('lets the dashboard, the address bar and tools through', () => {
        vi.stubEnv('NODE_ENV', 'development');

        expect(
            [
                call('/api/book/snapshot', {
                    host: 'localhost:3000',
                    'sec-fetch-site': 'same-origin',
                }),
                call('/api/book/pdf/abc', {
                    host: '127.0.0.1:3000',
                    'sec-fetch-site': 'none',
                }),
                call('/api/research/search?q=x', { host: '[::1]:3000' }),
            ].map((response) => isLetThrough(response)),
        ).toEqual([true, true, true]);
    });
});

describe('proxy languages', () => {
    it.each(['/', '/login', '/en', '/en/login', '/nl', '/nl/login'])(
        'leaves %s alone whatever the browser asks for',
        (path) => {
            vi.stubEnv('NODE_ENV', 'development');
            const response = call(path, {
                'accept-language': 'de-DE,de;q=0.9',
                host: 'localhost:3000',
            });
            expect(isLetThrough(response)).toBe(true);
        },
    );

    it.each([
        ['/fa', '/'],
        ['/fa/book?page=3', '/book?page=3'],
        ['/FA', '/'],
        ['/EN/contact', '/en/contact'],
        ['/NL', '/nl'],
    ])('keeps one address for each page: %s', (path, target) => {
        vi.stubEnv('NODE_ENV', 'development');
        const response = call(path, { host: 'localhost:3000' });
        expect(response.headers.get('location')).toBe(
            `http://localhost:3000${target}`,
        );
    });

    it('rewrites only pages to the Persian tree', async () => {
        vi.stubEnv('SKIP_ENV_VALIDATION', '1');
        const { default: nextConfig } = await import('../../next.config');
        const rewrites = await nextConfig.rewrites?.();
        const pages = Array.isArray(rewrites) ? [] : rewrites?.beforeFiles;
        const patterns = (pages ?? []).map(
            ({ source }) =>
                new RegExp(`^${source.replace(/:path/u, '')}$`, 'iu'),
        );
        const isRewritten = (path: string) =>
            patterns.some((pattern) => pattern.test(path));
        expect(
            ['/', '/book', '/login', '/entries', '/family', '/nlx'].filter(
                (path) => !isRewritten(path),
            ),
        ).toEqual([]);
        expect(
            [
                '/en',
                '/en/book',
                '/fa',
                '/fa/book',
                '/nl',
                '/nl/book',
                '/api/book/snapshot',
                '/_next/static/chunk.js',
                '/favicon.ico',
            ].filter(isRewritten),
        ).toEqual([]);
    });
});

describe('proxy in production', () => {
    it.each([
        ['/book?page=3', '/login?next=%2Fbook%3Fpage%3D3'],
        ['/dashboard', '/login?next=%2Fdashboard'],
        ['/en/research', '/en/login?next=%2Fen%2Fresearch'],
        ['/nl/research', '/nl/login?next=%2Fnl%2Fresearch'],
        ['/fa/book', '/login?next=%2Fbook'],
    ])('sends a visitor from %s to the login', (path, target) => {
        vi.stubEnv('NODE_ENV', 'production');
        const response = call(path, { host: 'book.example' });
        expect(response.headers.get('location')).toBe(
            `http://localhost:3000${target}`,
        );
    });

    it('opens the front page, the contact page and the login to everyone', () => {
        vi.stubEnv('NODE_ENV', 'production');
        for (const path of [
            '/',
            '/en',
            '/login',
            '/contact',
            '/en/contact',
            '/nl/contact',
        ]) {
            expect(
                call(path, { host: 'book.example' }).headers.get('location'),
            ).toBeNull();
        }
    });

    it('lets a visitor with a session cookie read private pages', () => {
        vi.stubEnv('NODE_ENV', 'production');

        expect(
            isLetThrough(
                call('/en/book?page=3', {
                    cookie: '__Secure-better-auth.session_token=x',
                    host: 'book.example',
                }),
            ),
        ).toBe(true);
    });

    it('leaves the APIs to check the session themselves', () => {
        vi.stubEnv('NODE_ENV', 'production');

        expect(
            isLetThrough(
                call('/api/book/content', {
                    host: 'evil.example:3000',
                    'sec-fetch-site': 'cross-site',
                }),
            ),
        ).toBe(true);
    });
});
