import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { endSession, hasSession, signIn } from '~/lib/access/loginRequests';
import { FailureKind } from '~/lib/request/requestFailure';

describe('the requests of the login', () => {
    const send =
        vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

    beforeEach(() => {
        vi.stubGlobal('fetch', send);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        send.mockReset();
    });

    it.each([
        [{ session: { id: '1' }, user: { id: '2' } }, true],
        [null, false],
    ])('take the session %o for a member: %s', async (session, isMember) => {
        send.mockResolvedValue(Response.json(session));

        await expect(hasSession()).resolves.toBe(isMember);
        expect(send.mock.calls[0]?.[0]).toBe('/api/auth/get-session');
        expect(send.mock.calls[0]?.[1]?.method).toBeUndefined();
    });

    it('send the email and the password as JSON and hand back the answer', async () => {
        const answer = Response.json({}, { status: 401 });
        send.mockResolvedValue(answer);

        await expect(signIn('mina@example.org', ' secret ')).resolves.toBe(
            answer,
        );
        expect(send).toHaveBeenCalledWith('/api/auth/sign-in/email', {
            body: '{"email":"mina@example.org","password":" secret "}',
            headers: { 'Content-Type': 'application/json' },
            method: 'POST',
        });
    });

    it('log out with a JSON body, the only kind the server accepts', async () => {
        send.mockResolvedValue(Response.json({ success: true }));

        await endSession();

        expect(send).toHaveBeenCalledWith('/api/auth/sign-out', {
            body: '{}',
            headers: { 'Content-Type': 'application/json' },
            method: 'POST',
        });
    });

    it.each([hasSession, endSession])(
        'say so when the server refuses or is out of reach',
        async (ask) => {
            send.mockResolvedValueOnce(Response.json({}, { status: 500 }));
            await expect(ask()).rejects.toMatchObject({
                kind: FailureKind.Broken,
            });

            send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
            await expect(ask()).rejects.toMatchObject({
                kind: FailureKind.Offline,
            });
        },
    );
});
