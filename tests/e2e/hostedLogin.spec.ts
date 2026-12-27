import { expect, type Page, test } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { splitLocale } from '~/lib/i18n/localePath';

import { HOSTED_ADDRESS } from './isolation';
import {
    DATABASE_VARIABLE,
    endEveryLogin,
    MEMBER,
    requiredSetting,
} from './sampleSite';
import { SiteServer } from './siteServer';

const BUILD_TIMEOUT_MS = 600_000;
const SESSION_COOKIE = 'better-auth.session_token';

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
    await hosted.server?.stop();
    if (hosted.output !== undefined) {
        await rm(hosted.output, { force: true, recursive: true });
    }
});

async function expectLoginFor(page: Page, address: string): Promise<void> {
    await expect(page.locator('input[name="password"]')).toBeVisible();
    const { pathname, searchParams } = new URL(page.url());
    expect(pathname).toBe(`/${splitLocale(address).locale}/login`);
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
    await page.goto('/nl/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/nl\/dashboard$/u);
    await endEveryLogin();
    const cookies = await context.cookies();
    expect(cookies.map(({ name }) => name)).toContain(SESSION_COOKIE);

    const wanted = '/nl/research?doc=countries%2Fjapan';
    await page.goto(wanted);
    await expectLoginFor(page, wanted);
    await logIn(page);

    await expect(page).toHaveURL(wanted);
    await expect(
        page.getByRole('heading', { level: 2, name: 'ژاپن' }),
    ).toBeVisible();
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
    await expect(page).toHaveURL(/\/en\/research$/u);
    answer.resolve(undefined);
    await expect(
        page.locator('main a[href*="doc=countries/japan"]').first(),
    ).toBeVisible();
});

test('a missing page of the dashboard keeps its 404', async ({ page }) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);

    const response = await page.goto('/en/book/nowhere');

    expect(response?.status()).toBe(404);
});

test('a private address with a dot is remembered like any other', async ({
    page,
}) => {
    await page.goto('/en/dashboard/old.html');

    await expectLoginFor(page, '/en/dashboard/old.html');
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
        await expect(
            page.getByRole('main').getByRole('link').first(),
        ).toHaveAttribute('href', home);
    });
}
