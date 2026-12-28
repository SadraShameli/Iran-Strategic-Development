import { once } from 'node:events';
import { connect } from 'node:net';

import {
    type APIRequestContext,
    expect,
    type Page,
    test,
} from '@playwright/test';
import { getTableName, type Table } from 'drizzle-orm';
import postgres from 'postgres';
import { z } from 'zod';

import { bookFiles, researchDocuments } from '~/server/db/schema';

import { BREAKING_SITE, RELEASE, REPORTS_PORT } from './isolation';

const RECEIVER = `http://127.0.0.1:${String(REPORTS_PORT)}`;
const VISITOR = '192.0.2.44';
const FORGED = '198.51.100.9';
const SEARCH = 'invented-search';
const COOKIE = 'invented-cookie';
const DOCUMENT = '/en/research?doc=countries%2Fnetherlands';
const SENTRY_IN_BROWSER = 'sentry.javascript';

const errorSchema = z.looseObject({
    contexts: z.looseObject({}),
    exception: z.object({
        values: z.array(z.looseObject({ type: z.string() })),
    }),
    release: z.string().optional(),
    tags: z.record(z.string(), z.union([z.number(), z.string()])).optional(),
    user: z.record(z.string(), z.string()).optional(),
});
const sentSchema = z.array(
    z.object({ items: z.array(z.looseObject({})), text: z.string() }),
);
const sessionSchema = z.object({ user: z.object({ id: z.string() }) });

type SentError = z.infer<typeof errorSchema>;

test.use({
    extraHTTPHeaders: { 'x-forwarded-for': `${FORGED}, ${VISITOR}` },
});

async function memberId(request: APIRequestContext): Promise<string> {
    const answer = await request.get('/api/auth/get-session');
    return sessionSchema.parse(await answer.json()).user.id;
}

async function received(): Promise<z.infer<typeof sentSchema>> {
    const answer = await fetch(RECEIVER);
    return sentSchema.parse(await answer.json());
}

async function errorWith(
    isWanted: (error: SentError) => boolean,
): Promise<SentError> {
    let found: SentError | undefined;
    await expect(async () => {
        const errors = (await received())
            .flatMap(({ items }) => items)
            .filter((item) => 'exception' in item)
            .map((item) => errorSchema.parse(item));
        found = errors.find(
            (error) => error.user?.ip_address === VISITOR && isWanted(error),
        );
        expect(found).toBeDefined();
    }).toPass();
    if (found === undefined) throw new Error('No such report has arrived.');
    return found;
}

async function without(table: Table, work: () => Promise<void>): Promise<void> {
    const url = process.env[BREAKING_SITE.databaseVariable] ?? '';
    const database = postgres(url, { max: 1 });
    const name = getTableName(table);
    await database`alter table ${database(name)} rename to gone`;
    try {
        await work();
    } finally {
        await database`alter table gone rename to ${database(name)}`;
        await database.end();
    }
}

async function throwIn(page: Page, message: string): Promise<void> {
    await page.evaluate((words) => {
        setTimeout(() => {
            throw new RangeError(words);
        }, 0);
    }, message);
}

test('an error that the site answers itself is reported with who had it', async ({
    request,
}) => {
    const id = await memberId(request);
    await without(bookFiles, async () => {
        const answer = await request.get(`/api/book/content?file=${SEARCH}.md`);
        expect(answer.status()).toBe(400);
        const list = await request.get('/api/book/content');
        expect(list.status()).toBe(500);
    });

    expect(await errorWith(({ tags }) => tags?.tag === 'book')).toMatchObject({
        exception: {
            values: [{ type: 'Error' }, { type: 'Error' }],
        },
        release: RELEASE,
        tags: { code: '42P01', program: 'web' },
        user: { id, ip_address: VISITOR },
    });
});

test('a page that breaks shows the number its report has', async ({ page }) => {
    const id = await memberId(page.request);
    await without(researchDocuments, async () => {
        await page.goto(`${DOCUMENT}&q=${SEARCH}`);
        const text = page.getByText('Error number:');
        await expect(text).toBeVisible();
        const [number = ''] = /\S+$/u.exec(await text.innerText()) ?? [];

        expect(
            await errorWith(({ tags }) => tags?.request === number),
        ).toMatchObject({
            release: RELEASE,
            user: { id, ip_address: VISITOR },
        });
    });
});

test('a broken page stays without a connection and comes back with it', async ({
    context,
    page,
}) => {
    const problem = page.getByRole('heading', { name: 'Something went wrong' });
    await without(researchDocuments, async () => {
        await page.goto(DOCUMENT);
        await expect(problem).toBeVisible();
        await context.setOffline(true);
        await page.getByRole('button', { name: 'Try again' }).click();
        await expect(page.getByText('There is no connection.')).toBeVisible();
        await expect(problem).toBeVisible();
    });
    await context.setOffline(false);

    await expect(problem).toBeHidden();
    await expect(
        page.getByRole('heading', { level: 2, name: 'هلند' }),
    ).toBeVisible();
});

test('an error in the browser is reported, and Sentry comes after the page', async ({
    page,
}) => {
    const id = await memberId(page.request);
    const early: string[] = [];
    let hasLoaded = false;
    page.on('load', () => {
        hasLoaded = true;
    });
    page.on('response', async (response) => {
        const isEarly = !hasLoaded;
        if (!response.url().includes('/_next/static/')) return;
        const code = await response.text();
        if (isEarly && code.includes(SENTRY_IN_BROWSER))
            early.push(response.url());
    });
    await page.goto('/en/dashboard');
    await page.waitForFunction(() => '__sentry_original__' in setTimeout);
    await throwIn(page, `Noor sees متن at ${SEARCH}`);

    const error = await errorWith(({ exception }) =>
        exception.values.some(({ type }) => type === 'RangeError'),
    );
    expect(error).toMatchObject({
        release: RELEASE,
        tags: { door: '/en/dashboard', program: 'browser' },
        transaction: '/[locale]/dashboard',
        user: { id, ip_address: VISITOR },
    });
    expect(early).toEqual([]);
});

test('no report holds words, searches, cookies or a forged address', async () => {
    const text = (await received()).map((sent) => sent.text).join('\n');

    expect(text).toContain(RELEASE);
    for (const secret of [
        'Noor',
        'reader@example.org',
        'متن',
        FORGED,
        SEARCH,
        COOKIE,
        'netherlands',
    ]) {
        expect(text).not.toContain(secret);
    }
});

test('a sender who leaves halfway is no fault of the site', async ({
    request,
}) => {
    const { host, port } = new URL(BREAKING_SITE.address);
    const doors = [
        '/api/contact',
        '/api/auth/sign-in/email',
        '/monitoring?o=1&p=2',
    ];
    for (const door of doors) {
        const socket = connect(Number(port), 'localhost');
        await once(socket, 'connect');
        socket.write(
            [
                `POST ${door} HTTP/1.1`,
                `Host: ${host}`,
                `Origin: ${BREAKING_SITE.address}`,
                'Content-Type: application/json',
                'Content-Length: 5000',
                '',
                '{"half":',
            ].join('\r\n'),
        );
        await request.get('/api/auth/get-session');
        socket.resetAndDestroy();
    }
    await without(researchDocuments, async () => {
        const answer = await request.get('/api/research/index');
        expect(answer.ok()).toBe(false);
    });
    await errorWith(({ tags }) => tags?.tag === 'research');

    const text = (await received()).map((sent) => sent.text).join('\n');
    expect(text).not.toContain('ECONNRESET');
});
