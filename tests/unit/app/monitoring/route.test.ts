import { getCurrentScope } from '@sentry/nextjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/app/monitoring/route';
import { startServerReports } from '~/lib/observability/server-sentry';

const OWN = 'https://invented@errors.example.test/1';
const FORGED = '198.51.100.1';
const VISITOR = '192.0.2.7';

const send =
    vi.fn<
        (address: string | URL, options?: RequestInit) => Promise<Response>
    >();

function envelope(dsn: string, type = 'event', user = {}): string {
    return [{ dsn }, { type }, { message: 'invented', user }]
        .map((line) => JSON.stringify(line))
        .join('\n');
}

function report(
    body = envelope(OWN),
    bytes = new TextEncoder().encode(body).length,
): Promise<Response> {
    return POST(
        new Request('https://book.example.test/monitoring', {
            body,
            headers: {
                'cf-connecting-ip': FORGED,
                'content-length': String(bytes),
                cookie: 'invented=secret',
                origin: 'https://book.example.test',
                referer: 'https://book.example.test/?q=secret',
                'user-agent': 'Invented Browser',
                'x-forwarded-for': `${FORGED}, ${VISITOR}`,
            },
            method: 'POST',
        }),
    );
}

async function passedOn(): Promise<{ headers: string; items: unknown[] }> {
    const options = send.mock.calls[0]?.[1];
    const text = await new Response(options?.body).text();
    return {
        headers: JSON.stringify([...new Headers(options?.headers)]),
        items: text.split('\n').map((line): unknown => JSON.parse(line)),
    };
}

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', OWN);
    getCurrentScope().setClient(undefined);
    send.mockReset().mockImplementation(() =>
        Promise.resolve(
            new Response('{"id":"invented"}', {
                headers: {
                    'set-cookie': 'invented=1',
                    'x-sentry-rate-limits': '60:error',
                },
            }),
        ),
    );
    vi.stubGlobal('fetch', send);
});

afterEach(() => {
    getCurrentScope().setClient(undefined);
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('a report of a visitor', () => {
    beforeEach(() => {
        startServerReports(OWN);
    });

    it('goes to our own address at Sentry', async () => {
        const answer = await report();

        expect(answer.status).toBe(200);
        expect(answer.headers.get('x-sentry-rate-limits')).toBe('60:error');
        expect(answer.headers.has('set-cookie')).toBe(false);
        expect(String(send.mock.calls[0]?.[0])).toMatch(
            /^https:\/\/errors\.example\.test\/api\/1\/envelope\//u,
        );
    });

    it('carries the address the proxy saw, not one the visitor names', async () => {
        await report(
            envelope(OWN, 'event', { id: 'mina', ip_address: FORGED }),
        );
        const { headers, items } = await passedOn();

        expect(items[2]).toEqual({
            message: 'invented',
            user: { id: 'mina', ip_address: VISITOR },
        });
        for (const secret of [FORGED, VISITOR, 'secret']) {
            expect(headers).not.toContain(secret);
        }
    });

    it('stays as it is when it is not an error', async () => {
        const times = envelope(OWN, 'span');
        await report(times);
        const { items } = await passedOn();

        expect(items).toEqual(
            times.split('\n').map((line): unknown => JSON.parse(line)),
        );
    });
});

describe('a Sentry that never answers', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        startServerReports(OWN);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('holds a visitor, and so the end of the site, for five seconds', async () => {
        send.mockImplementation(() => new Promise(() => undefined));
        const answered = vi.fn<(status: number) => void>();
        void report().then(({ status }) => {
            answered(status);
        });

        await vi.advanceTimersByTimeAsync(4900);
        expect(send).toHaveBeenCalledOnce();
        expect(answered).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(200);
        expect(answered).toHaveBeenCalledWith(504);
    });
});

describe('nothing goes to Sentry', () => {
    afterEach(() => {
        expect(send).not.toHaveBeenCalled();
    });

    it('without an address of our own', async () => {
        startServerReports(OWN);
        vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');

        expect((await report()).status).toBe(404);
    });

    it('before the reports of the server have started', async () => {
        expect((await report()).status).toBe(404);
    });

    it('for the address of somebody else', async () => {
        startServerReports(OWN);
        const other = envelope('https://other@errors.example.test/2');

        expect((await report(other)).status).toBe(403);
    });

    it.each([
        [0, 411],
        [1024 ** 2 + 1, 413],
    ])('with a length of %s', async (bytes, status) => {
        startServerReports(OWN);

        expect((await report(undefined, bytes)).status).toBe(status);
    });

    it('when it cannot be read', async () => {
        startServerReports(OWN);
        const broken = `${JSON.stringify({ dsn: OWN })}\n{"type":"event"}\n{`;

        expect((await report(broken)).status).toBe(400);
    });
});
