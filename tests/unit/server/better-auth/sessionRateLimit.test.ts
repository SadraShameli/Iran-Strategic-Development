import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionLimit } from '~/server/better-auth/SessionLimit';
import {
    sessionKey,
    sessionRateLimit,
} from '~/server/better-auth/sessionRateLimit';

const SITE = 'http://localhost:3000';
const MINUTE = 60_000;
const COOKIE = 'better-auth.session_token=invalid';

function site(limit: SessionLimit) {
    const auth = betterAuth({
        baseURL: SITE,
        database: memoryAdapter({
            account: [],
            rateLimit: [],
            session: [],
            user: [],
            verification: [],
        }),
        plugins: [sessionRateLimit(limit)],
        rateLimit: { customRules: { '/get-session': false }, enabled: true },
        secret: 'rate-limit-test-secret-0123456789',
    });
    return async (cookie: string): Promise<number> => {
        const { status } = await auth.handler(
            new Request(`${SITE}/api/auth/get-session`, {
                headers: { cookie, 'x-forwarded-for': '198.51.100.4' },
            }),
        );
        return status;
    };
}

describe('the limit on reading a session', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('refuses a burst and starts again a minute later', async () => {
        const ask = site(new SessionLimit(2, MINUTE));

        const burst = [await ask(COOKIE), await ask(COOKIE), await ask(COOKIE)];
        expect(burst).toEqual([200, 200, 429]);

        vi.advanceTimersByTime(MINUTE);
        expect(await ask(COOKIE)).toBe(200);
    });

    it('never counts a visitor without a login', async () => {
        const limit = new SessionLimit(0, MINUTE);
        const ask = site(limit);

        expect(await ask('another_app.session=1')).toBe(200);
        expect(await ask(COOKIE)).toBe(429);
    });

    it('counts every login on its own, and never keeps its token', async () => {
        const address = '192.0.2.1';
        const first = await sessionKey(address, async () => 'verified-a');

        expect(first).not.toContain('verified-a');
        expect(await sessionKey(null, async () => 'verified-a')).toBe(first);
        expect(await sessionKey(address, async () => 'verified-b')).not.toBe(
            first,
        );
        expect(await sessionKey(address, async () => false)).toBe(address);
        expect(await sessionKey(null, async () => false)).toBeNull();
    });

    it('forgets the counts of a window that is over', () => {
        const limit = new SessionLimit(1, MINUTE);

        expect(limit.allows('a', 0)).toBe(true);
        expect(limit.allows('a', MINUTE - 1)).toBe(false);
        expect(limit.allows('b', MINUTE - 1)).toBe(true);
        expect(limit.allows('a', MINUTE)).toBe(true);
    });
});
