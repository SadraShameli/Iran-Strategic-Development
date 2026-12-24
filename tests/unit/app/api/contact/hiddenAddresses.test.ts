import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SITE = 'https://garden.example.org';
const HIDDEN = '172.18.0.1';
const send = vi.fn<typeof fetch>();
const site: { post?: (request: Request) => Promise<Response> } = {};

async function statusesFrom(addresses: readonly string[]): Promise<number[]> {
    const statuses: number[] = [];
    for (const address of addresses) {
        const response = await site.post?.(
            new Request(`${SITE}/api/contact`, {
                body: JSON.stringify({
                    email: 'gardener@example.org',
                    message: 'بذر ریحان دارید؟',
                    name: 'باغبان',
                }),
                headers: {
                    'content-type': 'application/json',
                    host: 'garden.example.org',
                    origin: SITE,
                    'x-forwarded-for': address,
                },
                method: 'POST',
            }),
        );
        statuses.push(response?.status ?? 0);
    }
    return statuses;
}

function times(count: number, address: string): string[] {
    return Array.from({ length: count }, () => address);
}

beforeEach(async () => {
    vi.resetModules();
    vi.stubEnv('CONTACT_FROM', 'Garden <garden@example.org>');
    vi.stubEnv('RESEND_API_KEY', 'test_key');
    send.mockReset().mockImplementation(() =>
        Promise.resolve(new Response('{}')),
    );
    vi.stubGlobal('fetch', send);
    vi.spyOn(console, 'error').mockReturnValue();
    vi.doMock('~/server/contact/clientAddress', () => ({
        clientAddress: (headers: Headers) => {
            const address = headers.get('x-forwarded-for');
            return address === HIDDEN ? null : address;
        },
    }));
    const { POST } = await import('~/app/api/contact/route');
    site.post = POST;
});

afterEach(() => {
    vi.doUnmock('~/server/contact/clientAddress');
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.resetModules();
});

describe('the limits of the contact form', () => {
    it('counts only messages that were sent', async () => {
        send.mockImplementation(() =>
            Promise.resolve(new Response('{}', { status: 500 })),
        );
        await expect(statusesFrom(times(8, '203.0.113.1'))).resolves.toEqual(
            Array.from({ length: 8 }, () => 502),
        );
        send.mockImplementation(() => Promise.resolve(new Response('{}')));

        await expect(statusesFrom(times(6, '203.0.113.1'))).resolves.toEqual([
            200, 200, 200, 200, 200, 429,
        ]);
    });

    it('holds a place while a message is on its way', async () => {
        const { promise, resolve } = Promise.withResolvers<Response>();
        send.mockReturnValue(promise);
        const waiting = Array.from({ length: 6 }, () =>
            statusesFrom(['203.0.113.1']),
        );
        await vi.waitFor(() => {
            expect(send).toHaveBeenCalledTimes(5);
        });
        resolve(new Response('{}'));

        const statuses = await Promise.all(waiting);
        expect(statuses.flat().toSorted((a, b) => a - b)).toEqual([
            200, 200, 200, 200, 200, 429,
        ]);
    });

    it('stays open for others when six addresses send all they may', async () => {
        const six = Array.from({ length: 6 }, (_, index) =>
            times(5, `203.0.113.${String(index + 1)}`),
        ).flat();

        await statusesFrom(six);

        await expect(statusesFrom(['203.0.113.99'])).resolves.toEqual([200]);
    });

    it('sends ninety messages a day in all, within the free plan of Resend', async () => {
        vi.useFakeTimers({ now: 0, toFake: ['Date'] });
        const visitors = Array.from(
            { length: 90 },
            (_, index) => `198.51.100.${String(index)}`,
        );
        const first = await statusesFrom(visitors);

        vi.setSystemTime(23 * 60 * 60 * 1000);
        const sameDay = await statusesFrom(['203.0.113.1']);
        vi.setSystemTime(24 * 60 * 60 * 1000);
        const nextDay = await statusesFrom(['203.0.113.1']);
        vi.useRealTimers();

        expect(new Set(first)).toEqual(new Set([200]));
        expect([...sameDay, ...nextDay]).toEqual([429, 200]);
    });

    it('gives visitors without a public address a larger share together, not all of it', async () => {
        const hidden = await statusesFrom(times(31, HIDDEN));

        expect(hidden.filter((status) => status === 200)).toHaveLength(30);
        expect(hidden.at(-1)).toBe(429);
        await expect(statusesFrom(['203.0.113.99'])).resolves.toEqual([200]);
    });
});
