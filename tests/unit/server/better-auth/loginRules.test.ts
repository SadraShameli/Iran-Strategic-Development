import { afterEach, describe, expect, it, vi } from 'vitest';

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
});
