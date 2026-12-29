import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    keepMail,
    mockMailDatabase,
    stubMailSettings,
} from '~tests/stubs/keptMail';

import { CONTACT_EMAIL } from '~/lib/site/contact';

const SITE = 'https://book.example.org';
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 24);
const MESSAGE = {
    email: 'reader@example.org',
    message: 'سلام',
    name: 'خواننده',
};

const PASSED = {
    action: 'contact',
    hostname: 'localhost',
    success: true,
};

const complaints: string[] = [];
const route: { post?: (request: Request) => Promise<Response> } = {};

interface Sent {
    readonly body?: string;
    readonly headers?: Record<string, string>;
}

function from(address: string): Sent {
    return { headers: { 'x-forwarded-for': address } };
}

async function load(settings: Record<string, string> = {}): Promise<void> {
    vi.resetModules();
    stubMailSettings(settings);
    mockMailDatabase();
    const { POST } = await import('~/app/api/contact/route');
    route.post = POST;
}

function post(request: Request): Promise<Response> {
    if (route.post === undefined) throw new Error('the route is not loaded');
    return route.post(request);
}

function requestOf({ body = JSON.stringify(MESSAGE), headers = {} }: Sent) {
    return new Request(`${SITE}/api/contact`, {
        body: new TextEncoder().encode(body),
        headers: {
            'content-type': 'application/json',
            host: 'book.example.org',
            origin: SITE,
            'sec-fetch-site': 'same-origin',
            'x-forwarded-for': '203.0.113.1',
            ...headers,
        },
        method: 'POST',
    });
}

async function statusesOf(all: readonly Sent[]): Promise<number[]> {
    const statuses: number[] = [];
    for (const sent of all) statuses.push(await statusOf(sent));
    return statuses;
}

async function statusOf(sent: Sent = {}): Promise<number> {
    const response = await post(requestOf(sent));
    return response.status;
}

beforeEach(async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    complaints.length = 0;
    vi.spyOn(console, 'error').mockImplementation((...parts) => {
        complaints.push(parts.map(String).join(' '));
    });
    await load();
});

afterEach(() => {
    vi.useRealTimers();
    vi.doUnmock('~/server/db');
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.resetModules();
});

describe('POST /api/contact', () => {
    it('keeps the message of a visitor who is not signed in, as a mail to the author', async () => {
        const id = crypto.randomUUID();
        const response = await post(
            requestOf({ body: JSON.stringify({ ...MESSAGE, id }) }),
        );

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({ received: true });
        expect(keepMail).toHaveBeenCalledOnce();
        const [mail] = keepMail.mock.calls[0] ?? [];
        expect(mail).toMatchObject({ id, kind: 'contact' });
        expect(JSON.parse(mail?.body ?? '')).toMatchObject({
            html: expect.stringContaining(MESSAGE.message) as string,
            reply_to: [MESSAGE.email],
            subject: 'پیام تازه از فرم تماس وب‌سایت',
            text: expect.stringContaining(MESSAGE.message) as string,
            to: [CONTACT_EMAIL],
        });
    });

    it('refuses other sites and requests that do not say where they come from', async () => {
        await expect(
            statusesOf([
                { headers: { 'sec-fetch-site': 'cross-site' } },
                { headers: { 'sec-fetch-site': 'same-site' } },
                { headers: { origin: 'https://evil.example' } },
                { headers: { origin: 'null' } },
                { headers: { origin: '' } },
                { headers: { host: 'evil.example' } },
            ]),
        ).resolves.toEqual([403, 403, 403, 403, 403, 403]);
        expect(keepMail).not.toHaveBeenCalled();
    });

    it('takes only JSON', async () => {
        await expect(
            statusesOf([
                { headers: { 'content-type': 'text/plain' } },
                { headers: { 'content-type': 'application/jsonp' } },
                {
                    headers: {
                        'content-type': 'Application/JSON; charset=utf-8',
                    },
                },
            ]),
        ).resolves.toEqual([415, 415, 200]);
    });

    it('refuses a body over 32 KB, declared or not', async () => {
        const body = JSON.stringify({ ...MESSAGE, extra: 'a'.repeat(33_000) });

        await expect(
            statusesOf([
                { body },
                { body, headers: { 'content-length': '10' } },
                { headers: { 'content-length': '40000' } },
            ]),
        ).resolves.toEqual([413, 413, 413]);
        expect(keepMail).not.toHaveBeenCalled();
    });

    it('refuses what is not a message', async () => {
        await expect(
            statusesOf(
                [
                    '',
                    '{',
                    'null',
                    '[]',
                    JSON.stringify({ ...MESSAGE, email: 'reader' }),
                    JSON.stringify({ ...MESSAGE, name: 'a\r\nBcc: b' }),
                    JSON.stringify({ ...MESSAGE, message: ' ' }),
                    JSON.stringify({ ...MESSAGE, website: 1 }),
                    JSON.stringify({ ...MESSAGE, id: 'one' }),
                ].map((body) => ({ body })),
            ),
        ).resolves.toEqual(Array.from({ length: 9 }, () => 400));
        expect(keepMail).not.toHaveBeenCalled();
    });

    it('tells a robot that fills in the hidden field that all went well, and keeps nothing', async () => {
        const response = await post(
            requestOf({
                body: JSON.stringify({ ...MESSAGE, website: 'spam.example' }),
            }),
        );

        expect(await response.json()).toEqual({ received: true });
        expect(keepMail).not.toHaveBeenCalled();
    });

    it.each(['EMAIL_FROM', 'LETTERMINT_PROJECT_TOKEN'])(
        'says that sending is not set up without %s',
        async (name) => {
            await load({ [name]: '' });

            await expect(statusOf()).resolves.toBe(503);
            expect(keepMail).not.toHaveBeenCalled();
        },
    );

    it('says when the message could not be kept, and logs neither its text nor who wrote it', async () => {
        keepMail.mockRejectedValue(
            new Error(
                `Failed query: insert into "mail"\nparams: ${JSON.stringify(MESSAGE)}`,
                { cause: new Error('connection refused') },
            ),
        );

        const response = await post(requestOf({}));

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            error: 'The message could not be kept.',
        });
        expect(complaints).toEqual([
            'A contact message could not be kept: Error: A database query failed; caused by Error: connection refused',
        ]);
    });
});

describe('POST /api/contact behind the security check', () => {
    const KEYS = {
        TURNSTILE_SECRET_KEY: 'secret',
        TURNSTILE_SITE_KEY: 'site',
    };

    async function statusWith(
        answer: () => Promise<Response>,
    ): Promise<number> {
        await load(KEYS);
        vi.stubGlobal('fetch', answer);
        return statusOf({ headers: { 'x-turnstile-token': 'a-token' } });
    }

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it.each([
        ['passed', () => Promise.resolve(Response.json(PASSED)), 200, 1],
        [
            'failed',
            () => Promise.resolve(Response.json({ success: false })),
            403,
            0,
        ],
        ['cannot be done', () => Promise.reject(new Error('offline')), 503, 0],
    ])(
        'keeps a message only when the check has %s',
        async (_, answer, status, kept) => {
            await expect(statusWith(answer)).resolves.toBe(status);
            expect(keepMail).toHaveBeenCalledTimes(kept);
        },
    );
});

describe('POST /api/contact and its limits', () => {
    const five = Array.from({ length: 5 }, () => from('203.0.113.1'));

    it('takes five messages an hour from one address, whatever addresses it claims', async () => {
        await expect(statusesOf(five)).resolves.toEqual([
            200, 200, 200, 200, 200,
        ]);
        await expect(
            statusesOf([
                from('203.0.113.1'),
                from('198.51.100.9, 203.0.113.1'),
                from('198.51.100.9, 203.0.113.1, 10.0.0.2'),
                from('203.0.113.2'),
            ]),
        ).resolves.toEqual([429, 429, 429, 200]);
        expect(keepMail).toHaveBeenCalledTimes(6);
    });

    it('takes more an hour later', async () => {
        await statusesOf(five);
        vi.setSystemTime(NOW + HOUR - 1);
        await expect(statusOf()).resolves.toBe(429);
        vi.setSystemTime(NOW + HOUR);

        await expect(statusOf()).resolves.toBe(200);
    });

    it('does not count what it refused or what a robot sent', async () => {
        const ignored = [
            { body: '{' },
            { headers: { 'content-type': 'text/plain' } },
            { body: JSON.stringify({ ...MESSAGE, website: 'x' }) },
        ];
        await statusesOf([...ignored, ...ignored]);

        await expect(statusesOf(five)).resolves.toEqual([
            200, 200, 200, 200, 200,
        ]);
    });
});
