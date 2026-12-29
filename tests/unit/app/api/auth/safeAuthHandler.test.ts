import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { safeAuthHandler } from '~/app/api/auth/safeAuthHandler';
import { MEMBER_HEADER } from '~/lib/book/snapshot';

const AUTH = 'https://book.example.org/api/auth';
const LOGIN = `${AUTH}/sign-in/email`;

function login(body: string): Request {
    return new Request(LOGIN, {
        body,
        headers: { 'content-type': 'application/json', cookie: 'a=1' },
        method: 'POST',
    });
}

const nobody = () => Promise.resolve(null);

const log = vi.spyOn(console, 'error');

beforeEach(() => {
    log.mockReset().mockReturnValue();
});

afterEach(() => {
    log.mockReset();
});

describe('safeAuthHandler', () => {
    it('passes the request on unchanged', async () => {
        const answer = safeAuthHandler(
            async (request) =>
                Response.json({
                    body: await request.text(),
                    cookie: request.headers.get('cookie'),
                    method: request.method,
                    url: request.url,
                }),
            nobody,
        );

        const [posted, read] = await Promise.all([
            answer(login('{"email":"x"}')),
            answer(new Request(LOGIN)),
        ]);

        expect(await posted.json()).toEqual({
            body: '{"email":"x"}',
            cookie: 'a=1',
            method: 'POST',
            url: LOGIN,
        });
        expect(await read.json()).toMatchObject({ body: '', method: 'GET' });
    });

    it.each([
        ['198.51.100.7, 203.0.113.5, 104.16.0.9', '203.0.113.5'],
        [null, null],
    ])(
        'names the visitor to the login, whatever the browser claims: %s',
        async (forwardedFor, visitor) => {
            const answer = safeAuthHandler(
                (request) =>
                    Promise.resolve(
                        Response.json(request.headers.get('x-visitor-address')),
                    ),
                nobody,
            );
            const headers = new Headers({ 'x-visitor-address': '192.0.2.99' });
            if (forwardedFor !== null) {
                headers.set('x-forwarded-for', forwardedFor);
            }

            const response = await answer(new Request(LOGIN, { headers }));

            expect(await response.json()).toBe(visitor);
        },
    );

    it.each([
        ['sign-out', 200, '"cache"'],
        ['sign-out', 401, null],
        ['sign-in/email', 200, null],
    ])(
        'lets the browser forget the book after %s with status %i: %s',
        async (path, status, forgotten) => {
            const answer = safeAuthHandler(
                async () =>
                    Response.json(
                        { success: true },
                        { headers: { 'Set-Cookie': 'a=; Max-Age=0' }, status },
                    ),
                nobody,
            );

            const response = await answer(
                new Request(`${AUTH}/${path}`, {
                    body: '{}',
                    method: 'POST',
                }),
            );

            expect(response.status).toBe(status);
            expect(response.headers.get('clear-site-data')).toBe(forgotten);
            expect(response.headers.getSetCookie()).toEqual(['a=; Max-Age=0']);
            expect(await response.json()).toEqual({ success: true });
        },
    );

    it.each([
        ['its own member', 'mina', 200, 1],
        ['somebody else', 'gardener', 401, 0],
        ['nobody', null, 401, 0],
    ])(
        'answers a logout from a page of %s (%s) with status %i',
        async (_, pageOf, status, calls) => {
            const handler = vi.fn(() => Promise.resolve(new Response('{}')));

            const response = await safeAuthHandler(handler, () =>
                Promise.resolve({ id: 'mina' }),
            )(
                new Request(`${AUTH}/sign-out`, {
                    body: '{}',
                    headers: pageOf === null ? {} : { [MEMBER_HEADER]: pageOf },
                    method: 'POST',
                }),
            );

            expect(response.status).toBe(status);
            expect(handler).toHaveBeenCalledTimes(calls);
        },
    );

    it('refuses a body over 32 KB without asking the login', async () => {
        const handler = vi.fn(() => Promise.resolve(new Response('ok')));

        const response = await safeAuthHandler(
            handler,
            nobody,
        )(login('a'.repeat(32 * 1024 + 1)));

        expect(response.status).toBe(413);
        expect(handler).not.toHaveBeenCalled();
    });

    it('answers 500 without the reason when the login fails, and logs it without the query', async () => {
        const failing = safeAuthHandler(
            () =>
                Promise.reject(
                    new Error('Failed query: select "password"', {
                        cause: new Error('connection refused'),
                    }),
                ),
            nobody,
        );

        const response = await failing(login('{}'));

        expect(response.status).toBe(500);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({
            message: 'The login is not available.',
        });
        expect(log).toHaveBeenCalledExactlyOnceWith(
            'The login failed: Error: A database query failed; caused by Error: connection refused',
        );
    });
});
