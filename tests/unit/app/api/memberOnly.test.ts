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
const CHANGES_NOTHING = /^(?:GET|HEAD) |^POST book\/check\//u;
const UNAUTHORIZED = 401;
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
        const response = await nameAuthor(requestOf('reader'));
        return response.text();
    }

    function requestOf(memberId: null | string): Request {
        return new Request(URL_ON_SITE, {
            headers: memberId === null ? {} : { [MEMBER_HEADER]: memberId },
        });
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

    it.each([
        ['of somebody else', 'gardener'],
        ['that names nobody', null],
    ])('writes nothing from a page %s', async (_, memberId) => {
        vi.stubEnv('NODE_ENV', 'production');
        const handler = vi.fn(() => new Response('saved'));

        const response = await memberOnlyAs(handler)(requestOf(memberId));

        expect(response.status).toBe(UNAUTHORIZED);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(handler).not.toHaveBeenCalled();
    });

    it('needs no name of a member on this computer in development', async () => {
        vi.stubEnv('NODE_ENV', 'development');

        const response = await nameAuthor(requestOf(null));

        await expect(response.text()).resolves.toBe('local');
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

    it('refuses a visitor who is not signed in', async () => {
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
    });

    it('starts nothing for one member from a page of another', async () => {
        const handlers = await privateHandlers();
        const changing = handlers.filter(
            ({ name }) => !CHANGES_NOTHING.test(name),
        );
        expect(changing.length).toBeGreaterThan(4);
        const answers = await Promise.all(
            changing.map(async ({ handler, name }) => {
                const response = await handler(
                    new Request(URL_ON_SITE, {
                        headers: { [MEMBER_HEADER]: 'gardener' },
                        method: 'POST',
                    }),
                    undefined,
                );
                return `${name}: ${String(response.status)}`;
            }),
        );
        expect(answers).toEqual(
            changing.map(({ name }) => `${name}: ${String(UNAUTHORIZED)}`),
        );
    });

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
