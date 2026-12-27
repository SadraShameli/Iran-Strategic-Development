import { AsyncLocalStorage } from 'node:async_hooks';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

import {
    isPrivatePath,
    REQUESTED_ADDRESS_HEADER,
} from '~/lib/access/privateRoutes';
import { DUTCH_WORDS } from '~/lib/i18n/addressWords';

vi.stubGlobal('AsyncLocalStorage', AsyncLocalStorage);

const [{ NextRequest }, { config, proxy }, testing] = await Promise.all([
    import('next/server'),
    import('~/proxy'),
    import('next/experimental/testing/server'),
]);

const REFUSAL = {
    error: 'Only the dashboard itself can read the book.',
};

function arrival(path: string, headers: Record<string, string>): string {
    let address = path;
    for (let step = 0; step < 4; step += 1) {
        const location = call(address, headers).headers.get('location');
        if (location === null) return address;
        const { pathname, search } = new URL(location);
        address = `${pathname}${search}`;
    }
    throw new Error(`${path} never arrives`);
}

function call(path: string, headers: Record<string, string>): Response {
    return proxy(new NextRequest(`http://localhost:3000${path}`, { headers }));
}

function isLetThrough(response: Response): boolean {
    return (
        response.headers.get('x-middleware-next') === '1' ||
        shownPage(response) !== null
    );
}

function shownPage(response: Response): null | string {
    const page = response.headers.get('x-middleware-rewrite');
    if (page === null) return null;
    const { pathname, search } = new URL(page);
    return `${pathname}${search}`;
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
        '/dashboard/foo.html',
        '/en/book/foo.html',
        '/nl/research/old.site/page',
        '/nl/onderzoek/old.site/page',
        '/boek/foo.html',
        '/%E0%A4%A',
        '/en/foo%zz.html',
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
        '/en/foo.html',
        '/bookmarks/foo.html',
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
    it.each(['/', '/login', '/en', '/en/login', '/nl', '/nl/inloggen'])(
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

    it.each([
        ['/', '/fa'],
        ['/book?page=3', '/fa/book?page=3'],
        ['/research?doc=rc%2Fp18', '/fa/research?doc=rc%2Fp18'],
        ['/entries', '/fa/entries'],
        ['/family', '/fa/family'],
        ['/nlx', '/fa/nlx'],
        ['/%D8%A7', '/fa/%D8%A7'],
        ['/en', null],
        ['/en/book?page=3', null],
        ['/nl/contact', null],
        ['/nl/boek?page=3', '/nl/book?page=3'],
        ['/nl/inloggen', '/nl/login'],
        ['/api/book/snapshot', null],
    ])('shows the Persian page with its search for %s', (path, page) => {
        vi.stubEnv('NODE_ENV', 'development');

        expect(shownPage(call(path, { host: 'localhost:3000' }))).toBe(page);
    });
});

describe('one language in every address', () => {
    it.each([
        ['/nl/book?page=3', '/nl/boek?page=3'],
        ['/nl/login', '/nl/inloggen'],
        ['/en/onderzoek?doc=rc/p18', '/en/research?doc=rc/p18'],
        ['/zoeken?q=x', '/search?q=x'],
        ['/nl/edit/old.html', '/nl/bewerken/old.html'],
    ])('sends %s to %s once and for good', (path, target) => {
        vi.stubEnv('NODE_ENV', 'development');
        const response = call(path, { host: 'localhost:3000' });

        expect(response.status).toBe(308);
        expect(response.headers.get('location')).toBe(
            `http://localhost:3000${target}`,
        );
        expect(arrival(target, { host: 'localhost:3000' })).toBe(target);
    });

    it('sees the private pages under their Dutch words too, also with a dot', () => {
        for (const [shared, dutch] of DUTCH_WORDS) {
            if (!isPrivatePath(`/${shared}`)) continue;
            for (const url of [`/${dutch}/a.html`, `/nl/${dutch}/a.html`]) {
                expect(
                    testing.unstable_doesMiddlewareMatch({ config, url }),
                    url,
                ).toBe(true);
            }
        }
    });
});

describe('addresses with a dot', () => {
    it.each([
        ['/foo.html', '/fa/:path'],
        ['/book/foo.html', '/fa/:path'],
        ['/old.site/page', '/fa/:path'],
        ['/fa/foo.html', '/fa/:path'],
        ['/EN/foo.html', '/en/:path'],
        ['/nl/foo.pdf', '/nl/:path'],
        ['/api/foo.json', undefined],
        ['/_next/static/chunk.js', undefined],
        ['/plain', undefined],
    ])(
        'reach the page of a language after the public files: %s',
        async (path, page) => {
            vi.stubEnv('SKIP_ENV_VALIDATION', '1');
            const { default: nextConfig } = await import('../../next.config');
            const rewrites = await nextConfig.rewrites?.();
            const later = Array.isArray(rewrites) ? [] : rewrites?.afterFiles;
            const found = later?.find(({ source }) =>
                new RegExp(`^${source.replace(/:path/u, '')}$`, 'iu').test(
                    path,
                ),
            );

            expect(found?.destination).toBe(page);
        },
    );
});

describe('addresses with a broken percent code', () => {
    it.each([
        ['/%E0%A4%A', '/missing'],
        ['/en/%', '/en/missing'],
        ['/nl/foo%zz.html', '/nl/niet-gevonden'],
        ['/dashboard/%E0%A4%A', '/missing'],
    ])('lead to the missing page of the site: %s', (path, page) => {
        vi.stubEnv('NODE_ENV', 'production');
        const response = call(path, { host: 'book.example' });

        expect(response.headers.get('location')).toBe(
            `http://localhost:3000${page}`,
        );
    });

    it('leave a sound code alone', () => {
        vi.stubEnv('NODE_ENV', 'production');

        expect(isLetThrough(call('/%D8%A7', { host: 'book.example' }))).toBe(
            true,
        );
    });
});

describe('every address', () => {
    const MEMBER = { cookie: '__Secure-better-auth.session_token=x' };

    it.each([
        ['/fa/fa/book', '/book', '/login?next=%2Fbook'],
        ['/EN/book', '/en/book', '/en/login?next=%2Fen%2Fbook'],
        [
            '/nl/search?q=%E0',
            '/nl/zoeken?q=%E0',
            '/nl/inloggen?next=%2Fnl%2Fzoeken%3Fq%3D%25E0',
        ],
        ['/en/en/book', '/en/en/book', '/en/en/book'],
        ['/%62ook', '/%62ook', '/%62ook'],
        ['/NL/login', '/nl/inloggen', '/nl/inloggen'],
        ['/login?next=/login', '/login?next=/login', '/login?next=/login'],
        ['/FA/missing', '/missing', '/missing'],
        ['/dashboard/%E0%A4%A', '/missing', '/missing'],
        ['/en/book/x%zz.html', '/en/missing', '/en/missing'],
    ])(
        'comes to rest, for a member and for a visitor: %s',
        (path, forMember, forVisitor) => {
            vi.stubEnv('NODE_ENV', 'production');

            expect(arrival(path, MEMBER)).toBe(forMember);
            expect(arrival(path, {})).toBe(forVisitor);
        },
    );
});

describe('proxy in production', () => {
    it.each([
        ['/book?page=3', '/login?next=%2Fbook%3Fpage%3D3'],
        ['/dashboard', '/login?next=%2Fdashboard'],
        ['/en/research', '/en/login?next=%2Fen%2Fresearch'],
        ['/nl/research', '/nl/inloggen?next=%2Fnl%2Fonderzoek'],
        ['/fa/book', '/login?next=%2Fbook'],
        ['/dashboard/foo.html', '/login?next=%2Fdashboard%2Ffoo.html'],
        [
            '/en/dashboard/foo.html',
            '/en/login?next=%2Fen%2Fdashboard%2Ffoo.html',
        ],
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

    it.each([
        ['/research?doc=rc/p18', '/research?doc=rc/p18'],
        ['/en/book?page=3', '/en/book?page=3'],
    ])(
        'tells the page that %s was asked for, whatever the visitor claims',
        (path, address) => {
            vi.stubEnv('NODE_ENV', 'production');
            const response = call(path, {
                cookie: '__Secure-better-auth.session_token=x',
                host: 'book.example',
                [REQUESTED_ADDRESS_HEADER]: '/en/research?doc=other',
            });

            expect(
                response.headers.get(
                    `x-middleware-request-${REQUESTED_ADDRESS_HEADER}`,
                ),
            ).toBe(address);
        },
    );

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
