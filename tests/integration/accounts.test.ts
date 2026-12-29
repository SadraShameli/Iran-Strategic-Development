import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { AccountBook } from '~/server/access/AccountBook';

const SITE = 'https://book.example';
const PASSWORD = 'a long enough password';
const OTHER_PASSWORD = 'another long password';
const READER = {
    email: 'reader@example.org',
    name: 'Reader',
    password: PASSWORD,
};
const SIGN_IN_LIMIT = 10;
const HOOK_TIMEOUT_MS = 180_000;

const isDockerReady = await ThrowawayPostgres.isAvailable();

describe.skipIf(!isDockerReady)(
    'accounts in a real database (needs Docker)',
    () => {
        let database: SampleDatabase;
        let accounts: AccountBook;
        let closeDatabase: () => Promise<void>;
        let handler: (request: Request) => Promise<Response>;

        beforeAll(async () => {
            database = await startEmptyDatabase();
            vi.stubEnv('NODE_ENV', 'production');
            vi.stubEnv('BETTER_AUTH_SECRET', crypto.randomUUID());
            vi.stubEnv('BETTER_AUTH_URL', SITE);
            vi.stubEnv('DATABASE_URL', database.url);
            const [{ safeAuthHandler }, { auth }, db] = await Promise.all([
                import('~/app/api/auth/safeAuthHandler'),
                import('~/server/better-auth/config'),
                import('~/server/db'),
            ]);
            handler = safeAuthHandler(auth.handler, () =>
                Promise.resolve(null),
            );
            ({ closeDatabase } = db);
            accounts = new AccountBook(await auth.$context);
        }, HOOK_TIMEOUT_MS);

        afterAll(async () => {
            vi.unstubAllEnvs();
            await closeDatabase();
            await database.stop();
        }, HOOK_TIMEOUT_MS);

        const post = (path: string, forwardedFor: string, body: object) =>
            handler(
                new Request(`${SITE}/api/auth${path}`, {
                    body: JSON.stringify(body),
                    headers: {
                        'Content-Type': 'application/json',
                        Origin: SITE,
                        'X-Forwarded-For': forwardedFor,
                    },
                    method: 'POST',
                }),
            );

        const signIn = (password: string, forwardedFor: string) =>
            post('/sign-in/email', forwardedFor, {
                email: READER.email,
                password,
            });

        const sessionOf = async (cookie: string): Promise<unknown> => {
            const response = await handler(
                new Request(`${SITE}/api/auth/get-session`, {
                    headers: { cookie, 'X-Forwarded-For': '203.0.113.1' },
                }),
            );
            return response.json();
        };

        it('starts empty and refuses to sign anyone up', async () => {
            await expect(accounts.list()).resolves.toEqual([]);
            const response = await post(
                '/sign-up/email',
                '203.0.113.2',
                READER,
            );
            expect(response.status).toBe(400);
            await expect(accounts.list()).resolves.toEqual([]);
        });

        it('adds an account that can log in, once', async () => {
            await expect(
                accounts.add({ ...READER, password: 'too short' }),
            ).rejects.toThrow('12 to 128 characters');
            await accounts.add(READER);
            await expect(accounts.add(READER)).rejects.toThrow(
                'already has an account',
            );

            const response = await signIn(PASSWORD, '203.0.113.3');
            expect(response.status).toBe(200);
            const [cookie = ''] = response.headers.getSetCookie();
            expect(cookie).toMatch(/^__Secure-/u);
            expect(cookie).toContain('HttpOnly');
            expect(cookie).toContain('Secure');
            expect(cookie).toContain('SameSite=Lax');
            await expect(sessionOf(cookieOf(response))).resolves.toMatchObject({
                user: { email: READER.email },
            });
            const members = await accounts.list();
            expect(members).toMatchObject([
                { email: READER.email, name: 'Reader' },
            ]);
        });

        it('ends every session when the password changes', async () => {
            const before = cookieOf(await signIn(PASSWORD, '203.0.113.4'));
            await accounts.changePassword(READER.email, OTHER_PASSWORD);

            await expect(sessionOf(before)).resolves.toBeNull();
            const [old, current] = await Promise.all([
                signIn(PASSWORD, '203.0.113.5'),
                signIn(OTHER_PASSWORD, '203.0.113.5'),
            ]);
            expect([old.status, current.status]).toEqual([401, 200]);
        });

        it('limits log-in tries per real address, whatever the visitor claims', async () => {
            const attacker = '203.0.113.6';
            for (let attempt = 0; attempt < SIGN_IN_LIMIT; attempt += 1) {
                const response = await signIn('a wrong password', attacker);
                expect(response.status).toBe(401);
            }
            const statuses = await Promise.all(
                [
                    attacker,
                    `198.51.100.7, ${attacker}`,
                    `198.51.100.8, ${attacker}, 10.0.1.4`,
                ].map(async (forwardedFor) => {
                    const response = await signIn(OTHER_PASSWORD, forwardedFor);
                    return response.status;
                }),
            );
            expect(statuses).toEqual([429, 429, 429]);
            const elsewhere = await signIn(OTHER_PASSWORD, '203.0.113.7');
            expect(elsewhere.status).toBe(200);
        });

        it('removes an account with its sessions', async () => {
            const cookie = cookieOf(
                await signIn(OTHER_PASSWORD, '203.0.113.8'),
            );
            await accounts.remove(READER.email);

            await expect(sessionOf(cookie)).resolves.toBeNull();
            await expect(accounts.list()).resolves.toEqual([]);
            await expect(accounts.remove(READER.email)).rejects.toThrow(
                'There is no account',
            );
            await expect(
                accounts.changePassword(READER.email, PASSWORD),
            ).rejects.toThrow('There is no account');
        });
    },
);

function cookieOf(response: Response): string {
    return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; ');
}
