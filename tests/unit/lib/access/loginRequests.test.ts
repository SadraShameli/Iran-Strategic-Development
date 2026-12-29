import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { endSession, readMemberId, signIn } from '~/lib/access/loginRequests';
import { MEMBER_HEADER } from '~/lib/book/snapshot';
import { FailureKind } from '~/lib/request/requestFailure';

describe('the requests of the login', () => {
    const send =
        vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

    beforeEach(() => {
        vi.stubGlobal('fetch', send);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        send.mockReset();
    });

    it.each([
        [{ session: { id: '1' }, user: { id: '2' } }, '2'],
        [null, null],
    ])('read from the session %o the member %s', async (session, memberId) => {
        send.mockResolvedValue(Response.json(session));

        await expect(readMemberId()).resolves.toBe(memberId);
        expect(send.mock.calls[0]?.[0]).toBe('/api/auth/get-session');
        expect(send.mock.calls[0]?.[1]?.method).toBeUndefined();
    });

    it.each([
        ['who is logged in', readMemberId],
        ['to log out', () => endSession('2')],
    ])('give up when nobody answers for 5 seconds: %s', async (_, ask) => {
        vi.useFakeTimers();
        send.mockImplementation(
            (_url, init) =>
                new Promise((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => {
                        reject(init.signal?.reason as DOMException);
                    });
                }),
        );
        const failure = vi.fn();

        void ask().catch(failure);
        await vi.advanceTimersByTimeAsync(4999);
        expect(failure).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);

        expect(failure).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ kind: FailureKind.Offline }),
        );
    });

    it('send the email and the password as JSON and hand back the answer', async () => {
        const answer = Response.json({}, { status: 401 });
        send.mockResolvedValue(answer);

        await expect(signIn('mina@example.org', ' secret ', '')).resolves.toBe(
            answer,
        );
        expect(send).toHaveBeenCalledWith('/api/auth/sign-in/email', {
            body: '{"email":"mina@example.org","password":" secret "}',
            headers: { 'Content-Type': 'application/json' },
            method: 'POST',
        });
    });

    it('log out with a JSON body, the only kind the server accepts, and the member of the page', async () => {
        send.mockResolvedValue(Response.json({ success: true }));

        await endSession('2');

        expect(send).toHaveBeenCalledWith('/api/auth/sign-out', {
            body: '{}',
            headers: {
                'Content-Type': 'application/json',
                [MEMBER_HEADER]: '2',
            },
            method: 'POST',
            signal: expect.any(AbortSignal) as AbortSignal,
        });
    });

    it.each([readMemberId, () => endSession(null)])(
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
