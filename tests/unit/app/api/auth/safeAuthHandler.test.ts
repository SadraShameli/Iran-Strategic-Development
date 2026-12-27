import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { safeAuthHandler } from '~/app/api/auth/safeAuthHandler';

const LOGIN = 'https://book.example.org/api/auth/sign-in/email';

function login(body: string): Request {
    return new Request(LOGIN, {
        body,
        headers: { 'content-type': 'application/json', cookie: 'a=1' },
        method: 'POST',
    });
}

const log = vi.spyOn(console, 'error');

beforeEach(() => {
    log.mockReset().mockReturnValue();
});

afterEach(() => {
    log.mockReset();
});

describe('safeAuthHandler', () => {
    it('passes the request on unchanged', async () => {
        const answer = safeAuthHandler(async (request) =>
            Response.json({
                body: await request.text(),
                cookie: request.headers.get('cookie'),
                method: request.method,
                url: request.url,
            }),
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
        ['sign-out', 200, '"cache"'],
        ['sign-out', 401, null],
        ['sign-in/email', 200, null],
    ])(
        'lets the browser forget the book after %s with status %i: %s',
        async (path, status, forgotten) => {
            const answer = safeAuthHandler(async () =>
                Response.json(
                    { success: true },
                    { headers: { 'Set-Cookie': 'a=; Max-Age=0' }, status },
                ),
            );

            const response = await answer(
                new Request(`https://book.example.org/api/auth/${path}`, {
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

    it('refuses a body over 32 KB without asking the login', async () => {
        const handler = vi.fn(() => Promise.resolve(new Response('ok')));

        const response = await safeAuthHandler(handler)(
            login('a'.repeat(32 * 1024 + 1)),
        );

        expect(response.status).toBe(413);
        expect(handler).not.toHaveBeenCalled();
    });

    it('answers 500 without the reason when the login fails, and logs it without the query', async () => {
        const failing = safeAuthHandler(() =>
            Promise.reject(
                new Error('Failed query: select "password"', {
                    cause: new Error('connection refused'),
                }),
            ),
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
