import { getCurrentScope } from '@sentry/nextjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startServerReports } from '~/lib/observability/server-sentry';
import { takeReports } from '~/lib/observability/tunnel';
import { fullClientAddress as addressOf } from '~/server/contact/clientAddress';

const OWN = 'https://invented@errors.example.test/1';
const SITE = 'https://book.example.test';
const FORGED = '198.51.100.1';
const VISITOR = '192.0.2.7';
const RELEASE = '20261227-invented';
const OWN_FRAME = {
    filename: `${SITE}/_next/static/chunks/a1.js`,
    function: 'draw',
    lineno: 1,
};
const BROKEN = {
    exception: {
        values: [{ stacktrace: { frames: [OWN_FRAME] }, type: 'TypeError' }],
    },
};

const send =
    vi.fn<
        (address: string | URL, options?: RequestInit) => Promise<Response>
    >();
const visitorOf = vi.fn<(headers: Headers) => Promise<null | string>>();

let door = takeReports({ addressOf, visitorOf });

function envelope(more: object = BROKEN, type = 'event', dsn = OWN): string {
    return [{ dsn }, { type }, more]
        .map((line) => JSON.stringify(line))
        .join('\n');
}

function post(
    body: BodyInit = envelope(),
    headers: Record<string, string> = {},
): Promise<Response> {
    return door(
        new Request(`${SITE}/monitoring`, {
            body,
            headers: {
                'cf-connecting-ip': FORGED,
                'content-length': String(new Blob([body as string]).size),
                cookie: 'invented=secret',
                host: new URL(SITE).host,
                origin: SITE,
                referer: `${SITE}/en/book/planted?q=secret`,
                'sec-fetch-site': 'same-origin',
                'user-agent': 'Invented Browser',
                'x-forwarded-for': `${FORGED}, ${VISITOR}`,
                ...headers,
            },
            method: 'POST',
        }),
    );
}

function postFrom(address: string, body = envelope()): Promise<Response> {
    return post(body, { 'x-forwarded-for': `${FORGED}, ${address}` });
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
    vi.stubEnv('SENTRY_RELEASE', RELEASE);
    getCurrentScope().setClient(undefined);
    visitorOf.mockReset().mockResolvedValue(null);
    door = takeReports({ addressOf, visitorOf });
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
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
    getCurrentScope().setClient(undefined);
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('a report of a visitor', () => {
    beforeEach(() => {
        startServerReports(OWN, addressOf);
    });

    it('goes to our own address at Sentry', async () => {
        const answer = await post();

        expect(answer.status).toBe(200);
        expect(answer.headers.get('x-sentry-rate-limits')).toBe('60:error');
        expect(answer.headers.has('set-cookie')).toBe(false);
        expect(String(send.mock.calls[0]?.[0])).toMatch(
            /^https:\/\/errors\.example\.test\/api\/1\/envelope\//u,
        );
    });

    it('says of itself only what the server cannot know better', async () => {
        await post(
            envelope({
                ...BROKEN,
                environment: 'invented words',
                message: 'invented words',
                release: 'invented words',
                tags: { note: 'invented words', program: 'web' },
                user: { email: 'a@b.test', ip_address: FORGED },
            }),
        );
        const { headers, items } = await passedOn();

        expect(items[2]).toEqual({
            contexts: {},
            environment: process.env.NODE_ENV,
            exception: BROKEN.exception,
            release: RELEASE,
            tags: { door: '/en/book/*', program: 'browser' },
            user: { ip_address: VISITOR },
        });
        for (const secret of [FORGED, VISITOR, 'secret']) {
            expect(headers).not.toContain(secret);
        }
    });

    it.each(['/[omid]', '/:omid', '/(omid)', '/nl/[...omid]'])(
        'keeps an address typed as %s, like the name of a folder, to itself',
        async (typed) => {
            const hidden = typed.replace(/[^/]+$/u, '*');
            await post(envelope({ ...BROKEN, transaction: typed }), {
                referer: `${SITE}${typed}`,
            });
            const { items } = await passedOn();

            expect(items[2]).toMatchObject({
                tags: { door: hidden },
                transaction: hidden,
            });
            expect(JSON.stringify(items)).not.toContain('omid');
        },
    );

    it('keeps the folder of its page', async () => {
        const transaction = '/[locale]/book';
        await post(envelope({ ...BROKEN, transaction }));

        expect((await passedOn()).items[2]).toMatchObject({ transaction });
    });

    it('keeps the version of a page that was open during a deploy', async () => {
        await post(envelope({ ...BROKEN, release: '20261226-older' }));
        const { items } = await passedOn();

        expect(items[2]).toMatchObject({ release: '20261226-older' });
    });

    it.each([
        ['who is logged in', 'mina', undefined, 'mina'],
        ['for whom the page was made', 'mina', 'mina', 'mina'],
        ['nobody on a page of somebody else', 'mina', 'omid', undefined],
        ['nobody without a login', null, 'omid', undefined],
        ['nobody when the login is unknown', new Error('away'), 'omid', null],
    ])('names %s', async (_, login, claimed, named) => {
        visitorOf.mockImplementation(() =>
            login instanceof Error
                ? Promise.reject(login)
                : Promise.resolve(login),
        );
        await post(envelope({ ...BROKEN, user: { id: claimed } }));
        const { items } = await passedOn();

        expect(visitorOf.mock.calls[0]?.[0].get('cookie')).toBe(
            'invented=secret',
        );
        expect(items[2]).toHaveProperty('user', {
            ...(named && { id: named }),
            ip_address: VISITOR,
        });
    });

    it.each([
        ['an extension of the browser', 'chrome-extension://a1/_next/b.js'],
        ['no code at all', undefined],
    ])('stays here when it comes from %s', async (_, filename) => {
        const stacktrace = { frames: [{ ...OWN_FRAME, filename }] };
        const values = [{ stacktrace, type: 'TypeError' }];

        expect((await post(envelope({ exception: { values } }))).status).toBe(
            204,
        );
        expect(send).not.toHaveBeenCalled();
    });

    it('stays here when the server has told it already', async () => {
        const [value] = BROKEN.exception.values;
        const values = [{ ...value, type: 'TRPCClientError' }];

        expect((await post(envelope({ exception: { values } }))).status).toBe(
            204,
        );
    });

    it('keeps times that are times, and names nobody in them', async () => {
        const text = (value: string) => ({ type: 'string', value });
        await post(
            envelope(
                {
                    items: [
                        {
                            attributes: {
                                'browser.web_vital.lcp.value': { value: 12 },
                                planted: text('planted'),
                                program: text('planted'),
                            },
                            name: '/book/planted',
                            span_id: 'a1',
                        },
                    ],
                    planted: 'planted',
                },
                'span',
            ),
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
                ingest_settings: {
                    infer_ip: 'never',
                    infer_user_agent: 'never',
                },
                items: [
                    {
                        attributes: {
                            'browser.web_vital.lcp.value': { value: 12 },
                            program: text('browser'),
                            'sentry.environment': text(process.env.NODE_ENV),
                        },
                        name: '/book/*',
                        span_id: 'a1',
                    },
                ],
                version: 2,
            },
        ]);
    });

    it('has only so many parts', async () => {
        const items = Array.from({ length: 500 }, () => ({
            attributes: {},
            name: '/[a]',
        }));
        const [head = '', about = '', said = ''] = envelope(
            { items },
            'span',
        ).split('\n');
        await post([head, about, said, about, said].join('\n'));
        const { items: times } = await passedOn();
        expect(times).toHaveLength(3);
        expect(times[2]).toMatchObject({ items: { length: 100 } });

        send.mockClear();
        const errors = Array.from({ length: 50 }, () =>
            envelope().split('\n').slice(1),
        );
        await post([head, ...errors.flat()].join('\n'));
        expect((await passedOn()).items).toHaveLength(21);
    });
});

describe('a recording', () => {
    const data = new Uint8Array([123, 10, 0, 255, 10, 7]);

    function recording(length = data.length, after = ''): Blob {
        const lines = [
            { dsn: OWN },
            { type: 'replay_event' },
            { replay_id: 'a1', user: { id: 'omid' } },
            { length, type: 'replay_recording' },
        ].map((line) => JSON.stringify(line));
        return new Blob([`${lines.join('\n')}\n`, data, after]);
    }

    beforeEach(() => {
        startServerReports(OWN, addressOf);
        door = takeReports({
            addressOf,
            hasRecordings: true,
            visitorOf,
        });
    });

    it('goes on byte for byte, but names only whom the server knows', async () => {
        visitorOf.mockResolvedValue('mina');
        expect((await post(recording())).status).toBe(200);
        const sent = new Uint8Array(
            await new Response(send.mock.calls[0]?.[1]?.body).arrayBuffer(),
        );

        expect(sent.slice(-data.length)).toEqual(data);
        const event = new TextDecoder().decode(sent).split('\n').at(2);
        expect(JSON.parse(event ?? '')).toEqual({
            replay_id: 'a1',
            user: { ip_address: VISITOR },
        });
    });

    it('brings nothing else along', async () => {
        const more = `\n${envelope().split('\n').slice(1).join('\n')}`;

        expect((await post(recording(data.length, more))).status).toBe(400);
        expect((await post(recording(3))).status).toBe(400);
        expect(send).not.toHaveBeenCalled();
    });

    it('may be larger than another report', async () => {
        const large = { 'content-length': String(1024 ** 2) };
        expect((await post(recording(), large)).status).toBe(200);
        expect(
            (await post(envelope({ message: 'a'.repeat(200_000) }))).status,
        ).toBe(413);
    });

    it('stays here where a site has none', async () => {
        door = takeReports({ addressOf, visitorOf });

        expect((await post(recording())).status).not.toBe(200);
        expect(send).not.toHaveBeenCalled();
    });
});

describe('many reports', () => {
    const times = envelope({ items: [] }, 'span');

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        startServerReports(OWN, addressOf);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    async function postMany(
        count: number,
        address: (sent: number) => string,
        body = times,
    ): Promise<void> {
        for (let sent = 0; sent < count; sent += 1) {
            await postFrom(address(sent), body);
        }
    }

    it.each([
        ['one address', () => VISITOR],
        ['one network', (sent: number) => `2001:db8:1:2:${String(sent)}::1`],
        ['one short network', (sent: number) => `2001:db8::${String(sent)}`],
    ])(
        'from %s stop for a minute, and never stop another',
        async (_, address) => {
            await postMany(30, address);
            const refused = await postFrom(address(31), times);
            expect(refused.status).toBe(429);
            expect(refused.headers.get('retry-after')).toBe('60');
            expect((await postFrom('192.0.2.8', times)).status).toBe(200);

            vi.advanceTimersByTime(60_000);
            expect((await postFrom(address(32), times)).status).toBe(200);
            expect(send).toHaveBeenCalledTimes(32);
        },
    );

    it('of all visitors together stop too, and the log says so', async () => {
        await postMany(
            300,
            (sent) => `10${String(sent % 3)}.0.2.${String(sent % 100)}`,
        );

        expect((await postFrom('192.0.2.201', times)).status).toBe(429);
        expect((await postFrom('192.0.2.202', times)).status).toBe(429);
        expect(send).toHaveBeenCalledTimes(300);
        expect(console.warn).toHaveBeenCalledOnce();
    });

    it('of errors use up only a part of the month in a day', async () => {
        for (let minute = 0; minute < 3; minute += 1) {
            await postMany(25, () => VISITOR, envelope());
            vi.advanceTimersByTime(60_000);
        }

        expect(send).toHaveBeenCalledTimes(50);
        expect((await post(times)).status).toBe(200);
    });
});

describe('a Sentry that never answers', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        startServerReports(OWN, addressOf);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('holds no more than twenty reports in memory', async () => {
        send.mockImplementation(() => new Promise(() => undefined));
        const answers = Array.from({ length: 25 }, () => post());
        await vi.advanceTimersByTimeAsync(5000);
        const statuses = await Promise.all(
            answers.map(async (answer) => (await answer).status),
        );

        expect(send).toHaveBeenCalledTimes(20);
        expect(statuses.filter((status) => status === 429)).toHaveLength(5);
    });

    it('holds a visitor, and so the end of the site, for five seconds', async () => {
        send.mockImplementation(() => new Promise(() => undefined));
        const answered = vi.fn<(status: number) => void>();
        void post().then(({ status }) => {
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
        startServerReports(OWN, addressOf);
        vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');

        expect((await post()).status).toBe(404);
    });

    it('before the reports of the server have started', async () => {
        expect((await post()).status).toBe(404);
    });

    it('for the address of somebody else', async () => {
        startServerReports(OWN, addressOf);
        const other = 'https://other@errors.example.test/2';

        expect((await post(envelope(BROKEN, 'event', other))).status).toBe(403);
    });

    it.each([
        ['another site', { origin: 'https://other.example.test' }],
        ['another site by its own word', { 'sec-fetch-site': 'cross-site' }],
        ['no page', { origin: 'null' }],
    ])('from %s, and it is not even read', async (_, headers) => {
        startServerReports(OWN, addressOf);
        const read = vi.spyOn(Request.prototype, 'arrayBuffer');

        expect((await post(envelope(), headers)).status).toBe(403);
        expect(read).not.toHaveBeenCalled();
    });

    it.each([
        [0, 411],
        [200_001, 413],
    ])('with a length of %s', async (bytes, status) => {
        startServerReports(OWN, addressOf);
        const headers = { 'content-length': String(bytes) };

        expect((await post(envelope(), headers)).status).toBe(status);
    });

    it('when it cannot be read', async () => {
        startServerReports(OWN, addressOf);
        const broken = `${JSON.stringify({ dsn: OWN })}\n{"type":"event"}\n{`;

        expect((await post(broken)).status).toBe(400);
    });
});
