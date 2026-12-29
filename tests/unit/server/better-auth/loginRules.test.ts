import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { auth } from '~/server/better-auth/config';

const SITE = 'http://localhost:3000/api/auth';

afterEach(() => {
    vi.doUnmock('~/server/contact/clientAddress');
    vi.resetModules();
});

describe('the login', () => {
    it.each(['/update-user', '/update-user/'])(
        'has no address %s, so nobody can take the name of someone else',
        async (path) => {
            const answer = await auth.handler(
                new Request(`${SITE}${path}`, {
                    body: '{"name":"Somebody else"}',
                    headers: { 'content-type': 'application/json' },
                    method: 'POST',
                }),
            );

            expect(answer.status).toBe(404);
        },
    );

    it.each([
        ['203.0.113.4', 10],
        [null, 100],
    ])(
        'allows a visitor known as %j %i tries, since hidden visitors share them',
        async (address, most) => {
            vi.resetModules();
            vi.doMock('~/server/contact/clientAddress', () => ({
                clientAddress: () => address,
            }));
            const { auth: fresh } = await import('~/server/better-auth/config');
            const rule = fresh.options.rateLimit.customRules['/sign-in/email'];

            expect(rule(new Request(SITE)).max).toBe(most);
        },
    );

    it('tries no password when the security check is not passed', async () => {
        vi.resetModules();
        vi.doMock('~/server/humanCheck', () => ({
            humanCheck: () => Promise.resolve('refused'),
        }));
        const { auth: checked } = await import('~/server/better-auth/config');
        const trying = checked.handler(
            new Request(`${SITE}/sign-in/email`, {
                body: '{"email":"a@example.org","password":"wrong"}',
                headers: { 'content-type': 'application/json' },
                method: 'POST',
            }),
        );

        await expect(trying.then(({ status }) => status)).resolves.toBe(403);
        vi.doUnmock('~/server/humanCheck');
    });

    describe('while the database cannot be reached', () => {
        const limit = { isEnabled: false };

        beforeEach(async () => {
            const { rateLimit } = await auth.$context;
            limit.isEnabled = rateLimit.enabled;
            rateLimit.enabled = true;
            vi.spyOn(console, 'error').mockReturnValue();
        });

        afterEach(async () => {
            const { rateLimit } = await auth.$context;
            rateLimit.enabled = limit.isEnabled;
            vi.restoreAllMocks();
        });

        it.each([
            ['no cookie', {}],
            [
                'a cookie that nobody signed',
                { cookie: 'better-auth.session_token=made-up.signature' },
            ],
        ])(
            'still tells a visitor with %s that nobody is signed in, so no query ran',
            async (_, headers) => {
                const answer = await auth.handler(
                    new Request(`${SITE}/get-session`, { headers }),
                );

                expect(answer.status).toBe(200);
                expect(await answer.json()).toBeNull();
            },
        );

        it('lets nobody try a password that it cannot count', async () => {
            const trying = auth.handler(
                new Request(`${SITE}/sign-in/email`, {
                    body: '{"email":"a@example.org","password":"wrong"}',
                    headers: { 'content-type': 'application/json' },
                    method: 'POST',
                }),
            );

            await expect(trying).rejects.toThrow('rate_limit');
        });
    });
});
