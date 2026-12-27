import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSession, SIGNED_IN } from '~tests/stubs/betterAuth';

import { Access, authorOf, entryFor } from '~/server/access/member';

const nameMember = vi.hoisted(() => vi.fn());

vi.mock('~/server/captureError', () => ({ nameMember }));

const HEADERS = new Headers({ cookie: 'session=1' });

beforeEach(() => {
    getSession.mockClear();
    nameMember.mockClear();
});

afterEach(() => {
    getSession.mockResolvedValue(SIGNED_IN);
    vi.unstubAllEnvs();
});

describe('entryFor', () => {
    it('never asks for a session on this computer in development', async () => {
        vi.stubEnv('NODE_ENV', 'development');

        await expect(entryFor(HEADERS)).resolves.toEqual({
            access: Access.Local,
        });
        expect(getSession).not.toHaveBeenCalled();
    });

    it.each(['production', 'test', ''])(
        'asks for a session when NODE_ENV is %j',
        async (mode) => {
            vi.stubEnv('NODE_ENV', mode);
            getSession.mockResolvedValue(null);

            await expect(entryFor(HEADERS)).resolves.toEqual({
                access: Access.Refused,
            });
            expect(getSession).toHaveBeenCalledWith({ headers: HEADERS });
        },
    );

    it('knows the member by the session, and passes on nothing else', async () => {
        vi.stubEnv('NODE_ENV', 'production');

        await expect(entryFor(HEADERS)).resolves.toEqual({
            access: Access.Member,
            member: SIGNED_IN.user,
        });
    });

    it('names the member in reports, and nobody without one', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.resetModules();
        const [login, member] = await Promise.all([
            import('~tests/stubs/betterAuth'),
            import('~/server/access/member'),
        ]);
        await member.entryFor(HEADERS);
        login.getSession.mockResolvedValue(null);
        await member.entryFor(HEADERS);

        expect(nameMember.mock.calls).toEqual([[SIGNED_IN.user.id]]);
    });
});

describe('authorOf', () => {
    it('is the name of the member, the address without one, or the local computer', () => {
        const memberNamed = (name: string) =>
            authorOf({
                access: Access.Member,
                member: { email: 'reader@example.org', id: 'reader', name },
            });

        expect([
            memberNamed(' باغبان '),
            memberNamed('  '),
            authorOf({ access: Access.Local }),
        ]).toEqual(['باغبان', 'reader@example.org', 'local']);
    });
});
