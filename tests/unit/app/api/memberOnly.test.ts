import { readdir } from 'node:fs/promises';
import path from 'node:path';

import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { getSession, SIGNED_IN } from '~tests/stubs/betterAuth';

import { memberOnly, memberOnlyAs } from '~/app/api/memberOnly';
import { MEMBER_HEADER } from '~/lib/book/snapshot';

const API = path.join(process.cwd(), 'src', 'app', 'api');
const OPEN = new Set(['auth/[...all]/route.ts', 'contact/route.ts']);
const METHODS = new Set(['DELETE', 'GET', 'HEAD', 'PATCH', 'POST', 'PUT']);
const OTHER_MEMBER = 412;
const UNAUTHORIZED = 401;
const IMPORT_TIMEOUT_MS = 60_000;
const URL_ON_SITE = 'https://book.example/api';

type Handler = (request: Request, context: unknown) => Promise<Response>;

interface PrivateHandler {
    readonly handler: Handler;
    readonly name: string;
}

async function privateHandlers(): Promise<PrivateHandler[]> {
    const files = await readdir(API, { recursive: true });
    const routes = files.filter(
        (file) => file.endsWith('route.ts') && !OPEN.has(file),
    );
    const found = await Promise.all(
        routes.map(async (route) => {
            const exported = (await import(path.join(API, route))) as Record<
                string,
                unknown
            >;
            return Object.entries(exported)
                .filter(([method]) => METHODS.has(method))
                .map(([method, handler]) => ({
                    handler: handler as Handler,
                    name: `${method} ${route}`,
                }));
        }),
    );
    return found.flat();
}

describe('memberOnlyAs', () => {
    const nameAuthor = memberOnlyAs((_, author) => new Response(author));

    async function authorFor(mode: string): Promise<string> {
        vi.stubEnv('NODE_ENV', mode);
        const response = await nameAuthor(new Request(URL_ON_SITE));
        return response.text();
    }

    afterEach(() => {
        getSession.mockResolvedValue(SIGNED_IN);
        vi.unstubAllEnvs();
    });

    it('tells the handler who writes', async () => {
        await expect(authorFor('production')).resolves.toBe('Reader');
        await expect(authorFor('development')).resolves.toBe('local');
        getSession.mockResolvedValue({
            user: { email: 'reader@example.org', id: 'reader', name: ' ' },
        });
        await expect(authorFor('production')).resolves.toBe(
            'reader@example.org',
        );
    });

    it('never calls the handler for a visitor who is not signed in', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        getSession.mockResolvedValue(null);
        const handler = vi.fn(() => new Response('saved'));

        const response = await memberOnlyAs(handler)(new Request(URL_ON_SITE));

        expect(response.status).toBe(UNAUTHORIZED);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(handler).not.toHaveBeenCalled();
    });
});

describe('a page that was opened by one member', () => {
    const write = vi.fn(() => new Response('saved'));

    async function send(opener?: string): Promise<Response> {
        return memberOnlyAs(write)(
            new Request(URL_ON_SITE, {
                headers:
                    opener === undefined ? {} : { [MEMBER_HEADER]: opener },
            }),
        );
    }

    beforeEach(() => {
        vi.stubEnv('NODE_ENV', 'production');
        write.mockClear();
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('writes nothing in the name of another', async () => {
        const response = await send('mina');

        expect(response.status).toBe(OTHER_MEMBER);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(write).not.toHaveBeenCalled();
    });

    it.each([
        ['in the name of that member', SIGNED_IN.user.id],
        ['when it does not say who opened it', undefined],
    ])('writes %s', async (_, opener) => {
        const response = await send(opener);

        expect(await response.text()).toBe('saved');
    });

    it('writes in the local preview, which has no members', async () => {
        vi.stubEnv('NODE_ENV', 'development');

        expect(await (await send('mina')).text()).toBe('saved');
    });
});

describe('every private API route', () => {
    afterAll(() => {
        vi.resetModules();
    });

    beforeEach(() => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('SKIP_ENV_VALIDATION', '1');
        getSession.mockClear();
    });

    afterEach(() => {
        getSession.mockResolvedValue(SIGNED_IN);
        vi.unstubAllEnvs();
    });

    it(
        'refuses a visitor who is not signed in',
        async () => {
            getSession.mockResolvedValue(null);
            const handlers = await privateHandlers();
            expect(handlers.length).toBeGreaterThan(15);
            const answers = await Promise.all(
                handlers.map(async ({ handler, name }) => {
                    const response = await handler(new Request(URL_ON_SITE), {
                        params: Promise.resolve({ version: 'a'.repeat(64) }),
                    });
                    return `${name}: ${String(response.status)}`;
                }),
            );
            expect(answers).toEqual(
                handlers.map(({ name }) => `${name}: ${String(UNAUTHORIZED)}`),
            );
        },
        IMPORT_TIMEOUT_MS,
    );

    it('is every route, except the login and the contact form', async () => {
        const files = await readdir(API, { recursive: true });
        const routes = files.filter((file) => file.endsWith('route.ts'));
        const handlers = await privateHandlers();
        const guarded = new Set(
            handlers.map(({ name }) => name.replace(/^\S+ /u, '')),
        );

        expect(new Set(routes.filter((file) => !guarded.has(file)))).toEqual(
            OPEN,
        );
    });

    it('lets the local preview read without a session', async () => {
        vi.stubEnv('NODE_ENV', 'development');
        const response = await memberOnly(() => new Response('ok'))(
            new Request('http://localhost/api'),
        );
        expect(response.status).toBe(200);
        expect(getSession).not.toHaveBeenCalled();
    });

    it('serves a signed-in member', async () => {
        const response = await memberOnly(() => new Response('ok'))(
            new Request(URL_ON_SITE),
        );
        expect(await response.text()).toBe('ok');
        expect(response.headers.get(MEMBER_HEADER)).toBe('reader');
    });
});
