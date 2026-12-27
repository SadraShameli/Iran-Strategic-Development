import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

import { flush, getCurrentScope } from '@sentry/nextjs';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { ReportReceiver, type SentItem } from '~tests/stubs/ReportReceiver';

import {
    forNobody,
    nameVisitor,
    reportCaught,
    reportRequestError,
    startServerReports,
} from '~/lib/observability/server-sentry';

const SECRETS = {
    cookie: 'invented-session-value',
    name: 'Noor van Voorbeeld',
    password: 'invented-password',
    persian: 'متن پنهان کتاب',
    search: 'invented-search-word',
    token: 'inventedKey0123456789abcdef',
} as const;
const FORGED = '198.51.100.9';
const VISITORS = [
    { address: '192.0.2.1', id: 'mina' },
    { address: '192.0.2.2', id: 'omid' },
    { address: '192.0.2.3', id: null },
] as const;

let receiver: ReportReceiver;
let site: Server;

async function answer(address: string, headers = {}): Promise<void> {
    const { pathname, searchParams } = new URL(address, 'http://site.invalid');
    const id = searchParams.get('id');
    const place = `${pathname}/${id ?? 'stranger'}`;
    await delay(5);
    if (id !== null) nameVisitor(id);
    await delay(20);
    const error = Object.assign(
        new Error(`No ${SECRETS.persian} for ${SECRETS.name}`),
        { detail: SECRETS.name, digest: '4521' },
    );
    if (pathname === '/caught') {
        reportCaught(error, place);
        return;
    }
    await reportRequestError(
        error,
        { headers, method: 'GET', path: address },
        {
            renderSource: 'react-server-components',
            revalidateReason: undefined,
            routePath: `/[locale]${place}`,
            routerKind: 'App Router',
            routeType: 'render',
        },
    );
}

beforeAll(async () => {
    receiver = await ReportReceiver.start();
    startServerReports(receiver.dsn);
    site = createServer((request, response) => {
        void answer(request.url ?? '/', request.headers).then(() => {
            response.end();
        });
    });
    site.listen(0, '127.0.0.1');
    await once(site, 'listening');
});

afterAll(async () => {
    getCurrentScope().setClient(undefined);
    site.closeAllConnections();
    site.close();
    await receiver.stop();
});

async function visitAll(path: string): Promise<readonly SentItem[]> {
    const before = receiver.errors.length;
    const { port } = site.address() as AddressInfo;
    await Promise.all(
        VISITORS.map(({ address, id }) =>
            fetch(
                `http://127.0.0.1:${String(port)}${path}?q=${SECRETS.search}${id === null ? '' : `&id=${id}`}`,
                {
                    headers: {
                        authorization: `Bearer ${SECRETS.token}`,
                        cookie: `session=${SECRETS.cookie}`,
                        'x-forwarded-for': `${FORGED}, ${address}`,
                    },
                },
            ),
        ),
    );
    return newErrors(before, VISITORS.length);
}

async function newErrors(
    before: number,
    count: number,
): Promise<readonly SentItem[]> {
    await flush(5000);
    const errors = await receiver.errorsUntil(before + count);
    return errors.slice(before);
}

it.each(['/caught', '/render'])(
    'tells every visitor of %s apart, also at the same moment',
    async (path) => {
        const errors = await visitAll(path);
        const people = errors.map(({ tags, user }) => ({ tags, user }));

        expect(people).toHaveLength(VISITORS.length);
        for (const { address, id } of VISITORS) {
            const place = `${path}/${id ?? 'stranger'}`;
            const where =
                path === '/caught'
                    ? { tag: place }
                    : { door: `/[locale]${place}`, request: '4521' };
            expect(people).toContainEqual({
                tags: { ...where, program: 'web', times: 1 },
                user: { ...(id !== null && { id }), ip_address: address },
            });
        }
    },
);

it('sends nothing of what stood in the request or beside the error', async () => {
    const before = receiver.errors.length;
    const failures = [
        () => new URL(`postgres://site:${SECRETS.password}@[broken/book`),
        () => readFile(`/nowhere/${SECRETS.search}`),
        () => {
            throw Object.assign(new Error('refused'), {
                address: FORGED,
                config: { headers: { authorization: SECRETS.token } },
                request: { path: `/${SECRETS.search}` },
                response: { body: SECRETS.name },
            });
        },
    ];
    for (const [place, fails] of failures.entries()) {
        try {
            await fails();
        } catch (error) {
            reportCaught(error, `beside ${String(place)}`);
        }
    }
    const errors = await newErrors(before, failures.length);
    const sent = receiver.reports.map(({ text }) => text).join('\n');

    expect(errors).toHaveLength(failures.length);
    expect(errors.map(({ tags }) => tags)).toMatchObject([
        { code: 'ERR_INVALID_URL' },
        { code: 'ENOENT' },
        {},
    ]);
    for (const secret of [...Object.values(SECRETS), FORGED]) {
        expect(sent).not.toContain(secret);
    }
});

const WORDS = `Failed query: insert into "note"
params: planted note, seen at ${SECRETS.name} (acct:12:3)
    at ${SECRETS.name} (48251.37:1:1)
    at Noor (${import.meta.filename}:7:7)
planted@https://noor.example.test/planted.js:3:3`;

function changedLater(): Error {
    const error = new Error(WORDS);
    expect(error.stack).toContain('acct:12:3');
    error.message = 'Failed';
    return error;
}

function withCopiedLines(): Error {
    const error = new Error('Failed', { cause: new Error(WORDS) });
    const copied = WORDS.split('\n').filter((line) => /^\s*at /u.test(line));
    error.stack = [error.stack, ...copied].join('\n');
    return error;
}

it.each([
    ['in the error itself', () => new Error(WORDS)],
    ['in its cause', () => new Error('Failed', { cause: new Error(WORDS) })],
    [
        'in one of several errors',
        () => new AggregateError([new Error('one'), new Error(WORDS)], 'all'),
    ],
    ['copied to the end of the stack', withCopiedLines],
])('takes no words for a place in the code: %s', async (where, make) => {
    const before = receiver.errors.length;
    reportCaught(make(), where);
    const [error] = await newErrors(before, 1);
    const text = JSON.stringify(error);

    expect(text).toContain('serverSentry.test.ts');
    expect(text).not.toMatch(/Noor|acct|planted|48251/iu);
});

it('takes no words for a place when the message was changed or is no error', async () => {
    const before = receiver.errors.length;
    reportCaught(changedLater(), 'changed');
    reportCaught(WORDS, 'a text');
    const text = JSON.stringify(await newErrors(before, 2));

    expect(text).toContain('"tag":"changed"');
    expect(text).toContain('"tag":"a text"');
    expect(text).not.toMatch(/acct|planted|48251|van Voorbeeld/iu);
});

it('names nobody for work that outlives the visit that began it', async () => {
    const before = receiver.errors.length;
    const shared = createServer((_, response) => {
        nameVisitor('mina');
        forNobody(() => {
            setTimeout(() => {
                reportCaught(new Error('the connection broke'), 'shared work');
            }, 20);
        });
        reportCaught(new Error('the visit broke'), 'the visit');
        response.end();
    }).listen(0, '127.0.0.1');
    await once(shared, 'listening');
    const { port } = shared.address() as AddressInfo;
    await fetch(`http://127.0.0.1:${String(port)}`, {
        headers: { 'x-forwarded-for': '192.0.2.1' },
    });
    await delay(50);
    const errors = await newErrors(before, 2);
    shared.closeAllConnections();
    shared.close();

    const userOf = (tag: string) =>
        errors.find(({ tags }) => JSON.stringify(tags).includes(tag))?.user;
    expect(userOf('the visit')).toEqual({
        id: 'mina',
        ip_address: '192.0.2.1',
    });
    expect(userOf('shared work')).toEqual({});
});

it('names nobody outside of a request', async () => {
    const before = receiver.errors.length;
    nameVisitor('mina');
    reportCaught(new Error('in the background'), 'background');
    const [error] = await newErrors(before, 1);

    expect(error?.user).toEqual({});
});
