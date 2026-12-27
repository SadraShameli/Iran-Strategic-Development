import { getCurrentScope } from '@sentry/nextjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startServerReports } from '~/lib/observability/server-sentry';
import { takeReports } from '~/lib/observability/tunnel';

const OWN = 'https://invented@errors.example.test/1';
const FORGED = '198.51.100.1';
const VISITOR = '192.0.2.7';

const send =
    vi.fn<
        (address: string | URL, options?: RequestInit) => Promise<Response>
    >();

const visitorOf = vi.fn<(headers: Headers) => Promise<null | string>>();

let door = takeReports({ visitorOf });

function envelope(dsn: string, type = 'event', more = {}): string {
    return [{ dsn }, { type }, { platform: 'javascript', ...more }]
        .map((line) => JSON.stringify(line))
        .join('\n');
}

function report(
    body = envelope(OWN),
    bytes = new TextEncoder().encode(body).length,
    address = VISITOR,
): Promise<Response> {
    return door(
        new Request('https://book.example.test/monitoring', {
            body,
            headers: {
                'cf-connecting-ip': FORGED,
                'content-length': String(bytes),
                cookie: 'invented=secret',
                origin: 'https://book.example.test',
                referer: 'https://book.example.test/?q=secret',
                'user-agent': 'Invented Browser',
                'x-forwarded-for': `${FORGED}, ${address}`,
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
    visitorOf.mockReset().mockResolvedValue(null);
    door = takeReports({ visitorOf });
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

    it.each([
        ['who is logged in', () => Promise.resolve('mina'), { id: 'mina' }],
        ['nobody without a login', () => Promise.resolve(null), {}],
        [
            'nobody when that is unknown',
            () => Promise.reject(new Error('away')),
            {},
        ],
    ])('names %s, whatever the browser says', async (_, known, person) => {
        visitorOf.mockImplementation(known);
        await report(
            envelope(OWN, 'event', {
                message: 'invented words',
                user: { email: 'a@b.test', id: 'omid', ip_address: FORGED },
            }),
        );
        const { headers, items } = await passedOn();

        expect(visitorOf.mock.calls[0]?.[0].get('cookie')).toBe(
            'invented=secret',
        );
        expect(items[2]).toEqual({
            contexts: {},
            platform: 'javascript',
            user: { ...person, ip_address: VISITOR },
        });
        for (const secret of [FORGED, VISITOR, 'secret']) {
            expect(headers).not.toContain(secret);
        }
    });

    it('keeps times that are times, and names nobody in them', async () => {
        await report(
            envelope(OWN, 'span', {
                items: [
                    {
                        attributes: {
                            'browser.web_vital.lcp.value': { value: 12 },
                            planted: { value: 'planted' },
                        },
                        name: '/order/planted',
                        span_id: 'a1',
                    },
                ],
                version: 2,
            }),
        );
        const { items } = await passedOn();

        expect(visitorOf).not.toHaveBeenCalled();
        expect(items.slice(1)).toEqual([
            {
                content_type: 'application/vnd.sentry.items.span.v2+json',
                item_count: 1,
                type: 'span',
            },
            {
                items: [
                    {
                        attributes: {
                            'browser.web_vital.lcp.value': { value: 12 },
                        },
                        name: '*',
                        span_id: 'a1',
                    },
                ],
                platform: 'javascript',
                version: 2,
            },
        ]);
    });

    it('takes only so many parts of one post', async () => {
        const times = Array.from({ length: 500 }, () => ({
            attributes: {},
            name: '/[a]',
        }));
        const [head = '', about = '', said = ''] = envelope(OWN, 'span', {
            items: times,
        }).split('\n');
        const many = Array.from({ length: 50 }, () => [about, said]).flat();
        await report([head, ...many.slice(0, 8)].join('\n'));
        const { items } = await passedOn();
        expect(items).toHaveLength(9);
        expect(items[2]).toMatchObject({ items: { length: 100 } });

        send.mockClear();
        const small = envelope(OWN, 'span', { items: [] }).split('\n');
        await report([head, ...many.flatMap(() => small.slice(1))].join('\n'));
        expect((await passedOn()).items).toHaveLength(21);
    });

    it('lets recordings through only where a site has them', async () => {
        const recording = envelope(OWN, 'replay_event');
        expect((await report(recording)).status).toBe(204);
        expect(send).not.toHaveBeenCalled();

        door = takeReports({ hasRecordings: true });
        expect((await report(recording)).status).toBe(200);
        expect(send).toHaveBeenCalledOnce();
        expect((await report(recording, 1024 ** 2)).status).toBe(200);
        expect((await report(recording, 1024 ** 2 + 1)).status).toBe(413);
        const large = envelope(OWN, 'event', { message: 'a'.repeat(200_000) });
        expect((await report(large)).status).toBe(413);
    });
});

describe('many reports', () => {
    const times = envelope(OWN, 'span', { items: [] });

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        startServerReports(OWN);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('of one visitor stop for a minute, and never stop another', async () => {
        for (let sent = 0; sent < 30; sent += 1) await report(times);
        const refused = await report(times);
        expect(refused.status).toBe(429);
        expect(refused.headers.get('retry-after')).toBe('60');
        expect((await report(times, undefined, '192.0.2.8')).status).toBe(200);

        vi.advanceTimersByTime(60_000);
        expect((await report(times)).status).toBe(200);
        expect(send).toHaveBeenCalledTimes(32);
    });

    it('of all visitors together stop too', async () => {
        for (let sent = 0; sent < 300; sent += 1) {
            await report(times, undefined, `192.0.2.${String(sent)}`);
        }

        expect((await report(times, undefined, 'late')).status).toBe(429);
        expect(send).toHaveBeenCalledTimes(300);
    });

    it('of errors use up only a part of the month in a day', async () => {
        for (let minute = 0; minute < 3; minute += 1) {
            for (let sent = 0; sent < 25; sent += 1) await report();
            vi.advanceTimersByTime(60_000);
        }

        expect(send).toHaveBeenCalledTimes(50);
        expect((await report(times)).status).toBe(200);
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
        [200_001, 413],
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
