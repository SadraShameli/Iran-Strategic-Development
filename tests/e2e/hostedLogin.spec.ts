import { expect, type Page, test } from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { LOGIN_PATH } from '~/lib/access/privateRoutes';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { BUILDING_HEADER, ORDER_HEADER } from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

import { HOSTED_ADDRESS, repositoryRoot } from './isolation';
import {
    DATABASE_VARIABLE,
    endEveryLogin,
    MEMBER,
    requiredSetting,
    restoreSample,
} from './sampleSite';
import { SiteServer } from './siteServer';

const BUILD_TIMEOUT_MS = 600_000;
const SESSION_COOKIE = 'better-auth.session_token';

const FIRST_BUILD_TIMEOUT_MS = 60_000;
const SNAPSHOT = '/api/book/snapshot';
const PAGE_THAT_ASKS_NOTHING = '/en/contact';

const hosted: { output?: string; server?: SiteServer } = {};

test.use({ baseURL: HOSTED_ADDRESS });

test.beforeAll(async () => {
    test.setTimeout(BUILD_TIMEOUT_MS);
    hosted.output = await mkdtemp(path.join(tmpdir(), 'book-e2e-hosted-'));
    hosted.server = await SiteServer.startHosted(
        requiredSetting(DATABASE_VARIABLE),
        hosted.output,
    );
});

test.afterAll(async () => {
    await restoreSample();
    await hosted.server?.stop();
    if (hosted.output !== undefined) {
        await rm(hosted.output, { force: true, recursive: true });
    }
});

async function askForBook(page: Page) {
    const answer = await page.evaluate(askInPage, SNAPSHOT);
    const { data } = bookSnapshotSchema.safeParse(JSON.parse(answer.text));
    return {
        ...answer,
        building: answer.headers[BUILDING_HEADER.toLowerCase()],
        isFinished: (data?.version ?? null) !== null,
        order: answer.headers[ORDER_HEADER.toLowerCase()],
    };
}

async function askInPage(url: string) {
    const { href } = new URL(url, location.href);
    const timed = new Promise<PerformanceResourceTiming>((resolve) => {
        new PerformanceObserver((list, observer) => {
            const [timing] = list.getEntriesByName(href);
            if (!(timing instanceof PerformanceResourceTiming)) return;
            observer.disconnect();
            resolve(timing);
        }).observe({ type: 'resource' });
    });
    const response = await fetch(href, { cache: 'no-cache' });
    const text = await response.text();
    const { encodedBodySize, transferSize } = await timed;
    return {
        headers: Object.fromEntries(response.headers),
        sent: transferSize,
        status: response.status,
        stored: encodedBodySize,
        text,
    };
}

async function expectLoginFor(page: Page, address: string): Promise<void> {
    await expect(page.locator('input[name="password"]')).toBeVisible();
    const { pathname, searchParams } = new URL(page.url());
    expect(pathname).toBe(
        localizedPath(LOGIN_PATH, splitLocale(address).locale),
    );
    expect(searchParams.get('next')).toBe(address);
}

async function logIn(page: Page): Promise<void> {
    await page.locator('input[name="email"]').fill(MEMBER.email);
    await page.locator('input[name="password"]').fill(MEMBER.password);
    await page.locator('main form button[type="submit"]').click();
}

test('a visitor without a login gets the wanted page after logging in', async ({
    page,
}) => {
    const wanted = '/en/research?doc=countries%2Fnetherlands&line=17';
    await page.goto(wanted);
    await expectLoginFor(page, wanted);

    await logIn(page);

    await expect(page).toHaveURL(wanted);
    await expect(
        page.getByRole('heading', { level: 2, name: 'هلند' }),
    ).toBeVisible();
});

test('a login that expired on the server returns to the wanted page too', async ({
    context,
    page,
}) => {
    await page.goto('/nl/inloggen');
    await logIn(page);
    await expect(page).toHaveURL(/\/nl\/overzicht$/u);
    await endEveryLogin();
    const cookies = await context.cookies();
    expect(cookies.map(({ name }) => name)).toContain(SESSION_COOKIE);

    const wanted = '/nl/onderzoek?doc=countries%2Fjapan';
    await page.goto(wanted);
    await expectLoginFor(page, wanted);
    await logIn(page);

    await expect(page).toHaveURL(wanted);
    await expect(
        page.getByRole('heading', { level: 2, name: 'ژاپن' }),
    ).toBeVisible();
});

test('an ended login leaves no private page readable, also through Back', async ({
    page,
}) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await page.locator('a[href="/en/research"]').first().click();
    await expect(page).toHaveURL(/\/en\/research$/u);
    await page.locator('a[href="/en/search"]').first().click();
    await expect(page).toHaveURL(/\/en\/search$/u);

    await endEveryLogin();
    await page.goBack();

    await expect(page.locator('input[name="password"]')).toBeVisible();
    await page.goBack();
    await expect(page.locator('input[name="password"]')).toBeVisible();
});

test('an ended login keeps an unsaved text on the page', async ({ page }) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await page.goto(`/en/edit?file=${encodeURIComponent(MANIFEST_FILE)}`);
    await page.locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.type('\n# not saved yet');

    await endEveryLogin();

    await expect(
        page.locator('[data-slot="connection-bar"][role="alert"]'),
    ).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(6000);
    await expect(page.locator('.cm-content')).toContainText('not saved yet');

    await page.keyboard.press('ControlOrMeta+z');
    await expect(page.locator('.cm-content')).not.toContainText('not saved');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect(page.locator('.cm-content')).toContainText('not saved yet');
});

test('a dashboard page shows its shape before the server answers', async ({
    page,
}) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    const link = page.locator('a[href="/en/research"]').first();
    await expect(link).toBeVisible();
    await page.waitForLoadState('networkidle');
    const answer = Promise.withResolvers<undefined>();
    await page.route(
        (url) => url.pathname === '/en/research',
        async (route) => {
            await answer.promise;
            await route.continue();
        },
    );

    await link.click();

    await expect(page.locator('main [aria-busy="true"]').first()).toBeVisible();
    await expect(page.locator('main .appear-late')).toHaveCSS('opacity', '1');
    await expect(page).toHaveURL(/\/en\/research$/u);
    answer.resolve(undefined);
    await expect(
        page.locator('main a[href*="doc=countries/japan"]').first(),
    ).toBeVisible();
});

test('a missing page of the dashboard says so inside the dashboard', async ({ page }) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);

    await page.goto('/en/book/nowhere');

    await expect(
        page.getByRole('main').getByText('This page does not exist'),
    ).toBeVisible();
    await expect(page.locator('[data-slot="sidebar-container"]')).toBeVisible();
});

for (const { address, tree } of [
    { address: '/research?doc=countries%2Fjapan', tree: '/fa/research' },
    { address: '/en/research?doc=countries%2Fjapan', tree: '/en/research' },
]) {
    test(`the router learns the search of ${address}`, async ({ page }) => {
        const { locale } = splitLocale(address);
        await page.goto(localizedPath('/login', locale));
        await logIn(page);
        await expect(page).toHaveURL(/\/dashboard$/u);

        const response = await page.request.get(address, {
            headers: { RSC: '1' },
        });
        const { search } = new URL(address, HOSTED_ADDRESS);
        const headers = response.headers();

        expect(headers['x-nextjs-rewritten-path'] ?? tree).toBe(tree);
        expect(
            `?${headers['x-nextjs-rewritten-query'] ?? search.slice(1)}`,
        ).toBe(search);
    });
}

test('a Persian link opens the document it names', async ({ page }) => {
    await page.goto('/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/dashboard$/u);
    await page.evaluate(() => {
        Object.assign(globalThis, { isSamePage: true });
    });
    await page.locator('a[href="/research"]').first().click();
    await page.locator('a[href*="doc=countries/japan"]').first().click();

    await expect(page).toHaveURL(/doc=countries(?:%2F|\/)japan/u);
    await expect(
        page.getByRole('heading', { level: 2, name: 'ژاپن' }),
    ).toBeVisible();
    expect(await page.evaluate(() => 'isSamePage' in globalThis)).toBe(true);
});

test('a private address with a dot is remembered like any other', async ({
    page,
}) => {
    await page.goto('/en/dashboard/old.html');

    await expectLoginFor(page, '/en/dashboard/old.html');
});

test('the browser keeps the book, asks each time, and gives it to nobody without a login', async ({
    page,
}) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await page.goto(PAGE_THAT_ASKS_NOTHING);
    await expect
        .poll(
            async () => {
                const { building, isFinished } = await askForBook(page);
                return { building, isFinished };
            },
            { timeout: FIRST_BUILD_TIMEOUT_MS },
        )
        .toEqual({ building: 'false', isFinished: true });

    const kept = await askForBook(page);
    expect(kept.isFinished).toBe(true);
    expect(kept.sent).toBeLessThan(kept.stored);
    expect(kept.headers['cache-control']).toBe('private, no-cache');

    const saved = await page.evaluate(
        async ({ file, url }) => {
            const query = new URLSearchParams({ file }).toString();
            const opened = await fetch(`${url}?${query}`);
            const { sha256, text } = (await opened.json()) as {
                sha256: string;
                text: string;
            };
            const answer = await fetch(url, {
                body: JSON.stringify({ file, sha256, text: `${text}\n` }),
                headers: { 'Content-Type': 'application/json' },
                method: 'PUT',
            });
            return (await answer.json()) as { sha256: string };
        },
        { file: MANIFEST_FILE, url: '/api/book/content' },
    );
    const updating = await askForBook(page);
    expect(updating.headers.etag).toBe(kept.headers.etag);
    expect(updating.sent).toBeLessThan(updating.stored);
    expect(kept.order).not.toBe(saved.sha256);
    expect([updating.building, updating.order]).toEqual(['true', saved.sha256]);

    await endEveryLogin();
    const refused = await askForBook(page);
    expect(refused.status).toBe(401);
    expect(refused.isFinished).toBe(false);
    expect(refused.text).not.toContain('chapters');
    expect(refused.headers['cache-control']).toBe('no-store');
});

for (const { address, home } of [
    { address: '/%E0%A4%A', home: '/' },
    { address: '/en/%E0%A4%A', home: '/en' },
    { address: '/nl/old%zz.html', home: '/nl' },
]) {
    test(`the site itself answers the broken address ${address}`, async ({
        page,
    }) => {
        const response = await page.goto(address);

        expect(response?.status()).toBe(404);
        expect(new URL(page.url()).pathname).toBe(address);
        await expect(
            page.getByRole('main').getByRole('link').first(),
        ).toHaveAttribute('href', home);
    });
}

test('the public pages name the address of the site, not of the build', async ({
    page,
}) => {
    await page.goto('/en/contact');

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `${HOSTED_ADDRESS}/en/contact`,
    );
    await page.goto('/en');
    await expect(page.getByRole('main').locator('#plan')).toBeVisible();
});

test('the script policy of the server blocks nothing the site needs', async ({
    page,
}) => {
    const compose = await readFile(
        path.join(repositoryRoot, 'docker-compose.production.yml'),
        'utf8',
    );
    const policy = /contentSecurityPolicy=(?<policy>.+)/u.exec(compose)?.groups
        ?.policy;
    expect(policy).toContain('script-src ');
    const refused: string[] = [];
    await page.exposeFunction('noteRefusal', (what: string) => {
        refused.push(what);
    });
    await page.addInitScript(() => {
        document.addEventListener(
            'securitypolicyviolation',
            ({ blockedURI, violatedDirective }) => {
                const note: unknown = Reflect.get(globalThis, 'noteRefusal');
                if (typeof note === 'function')
                    note(`${violatedDirective} ${blockedURI}`);
            },
        );
    });
    await page.route(
        (url) => url.origin === HOSTED_ADDRESS,
        async (route) => {
            const response = await route.fetch({ maxRedirects: 0 });
            await route.fulfill({
                headers: {
                    ...response.headers(),
                    'content-security-policy': policy ?? '',
                },
                response,
            });
        },
    );

    await page.goto('/en');
    await expect(page.locator('canvas[data-ready]')).toBeAttached({
        timeout: 30_000,
    });
    await page.goto('/en/contact');
    await page.locator('main form button[type="submit"]').click();
    await expect(page.locator('main [aria-invalid="true"]')).toHaveCount(3);
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await page.goto('/en/book');
    await expect(
        page.getByTestId('book-viewer').locator('.page canvas').first(),
    ).toBeVisible({ timeout: FIRST_BUILD_TIMEOUT_MS });
    await page.goto(`/en/edit?file=${encodeURIComponent(MANIFEST_FILE)}`);
    await expect(page.locator('.cm-content')).toBeVisible();

    expect(refused).toEqual([]);
});

test('only the Persian pages ask for the Persian letters ahead, and keep them', async ({
    page,
}) => {
    const ahead = page.locator('link[rel="preload"][as="font"]');
    await page.goto('/en');
    await expect(ahead).toHaveCount(0);

    await page.goto('/');
    await expect(ahead).toHaveCount(2);
    const font = await page.request.get(
        (await ahead.first().getAttribute('href')) ?? '',
    );

    expect(font.status()).toBe(200);
    expect(font.headers()['cache-control']).toContain('immutable');
});

for (const { address, text, type } of [
    { address: '/robots.txt', text: 'Disallow: /nl/boek', type: 'text/plain' },
    { address: '/sitemap.xml', text: '/nl/contact</loc>', type: 'xml' },
]) {
    test(`search engines get ${address} and not a page of the site`, async ({
        request,
    }) => {
        const answer = await request.get(address);

        expect(answer.status()).toBe(200);
        expect(answer.headers()['content-type']).toContain(type);
        expect(await answer.text()).toContain(text);
    });
}

test('an address that does not exist answers with 404', async ({ page }) => {
    const response = await page.goto('/en/nowhere');

    expect(response?.status()).toBe(404);
});

test('a member who opens the login goes on to the dashboard', async ({
    page,
}) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);

    await page.goto('/en/login');

    await expect(page).toHaveURL(/\/en\/dashboard$/u);
});

test('the drawing of the front page is there again after a visit elsewhere', async ({
    page,
}) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => {
        problems.push(error.message);
    });
    await page.goto('/en');
    const drawing = page.locator('canvas.front-canvas[data-ready]');
    await expect(drawing).toBeAttached();
    await page.locator('header a[href="/en/contact"]').click();
    await expect(page).toHaveURL(/\/en\/contact$/u);

    await page.goBack();

    await expect(drawing).toBeVisible();
    expect(problems).toEqual([]);
});
