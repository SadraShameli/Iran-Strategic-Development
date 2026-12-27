import type { Page, Response } from '@playwright/test';

import { LOGIN_PATH } from '~/lib/access/privateRoutes';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

import { endLogin, logIn, SESSION_COOKIE } from './sampleSite';
import { editHref, expect, SNAPSHOT, test, VISITOR } from './support';

const UNAUTHORIZED = 401;

test.use({ storageState: VISITOR });

async function expectLoginFor(page: Page, address: string): Promise<void> {
    await expect(page.locator('input[name="password"]')).toBeVisible();
    const { pathname, searchParams } = new URL(page.url());
    expect(pathname).toBe(
        localizedPath(LOGIN_PATH, splitLocale(address).locale),
    );
    expect(searchParams.get('next')).toBe(address);
}

function isRefusedPoll(response: Response): boolean {
    return (
        new URL(response.url()).pathname === SNAPSHOT &&
        response.status() === UNAUTHORIZED
    );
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
    site,
}) => {
    await page.goto('/nl/inloggen');
    await logIn(page);
    await expect(page).toHaveURL(/\/nl\/overzicht$/u);
    await endLogin(context, site);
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
    context,
    page,
    site,
}) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await page.locator('a[href="/en/research"]').first().click();
    await expect(page).toHaveURL(/\/en\/research$/u);
    await page.locator('a[href="/en/search"]').first().click();
    await expect(page).toHaveURL(/\/en\/search$/u);

    await endLogin(context, site);
    await page.goBack();

    await expect(page.locator('input[name="password"]')).toBeVisible();
    await page.goBack();
    await expect(page.locator('input[name="password"]')).toBeVisible();
});

test('an ended login keeps an unsaved text on the page', async ({
    context,
    page,
    site,
}) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await page.goto(editHref(MANIFEST_FILE));
    await page.locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.type('\n# not saved yet');

    await endLogin(context, site);

    await expect(page.locator('[data-slot="ended-login"]')).toBeVisible({
        timeout: 15_000,
    });
    await page.waitForResponse(isRefusedPoll);
    await page.waitForResponse(isRefusedPoll);
    await expect(page.locator('.cm-content')).toContainText('not saved yet');

    await page.keyboard.press('ControlOrMeta+z');
    await expect(page.locator('.cm-content')).not.toContainText('not saved');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect(page.locator('.cm-content')).toContainText('not saved yet');
});

test('logging out shows at once that it is on its way', async ({ page }) => {
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    const answer = Promise.withResolvers<undefined>();
    await page.route('**/api/auth/sign-out', async (route) => {
        await answer.promise;
        await route.continue();
    });

    await page.getByRole('button', { name: 'Account and settings' }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-leaving', '');
    await expect(
        page.getByRole('status').filter({ hasText: 'The page is opening' }),
    ).toHaveCount(1);
    answer.resolve(undefined);
    await expect(page).toHaveURL(/\/en$/u);
    await expect(page.locator('html')).not.toHaveAttribute('data-leaving');
});

test('a private address with a dot is remembered like any other', async ({
    page,
}) => {
    await page.goto('/en/dashboard/old.html');

    await expectLoginFor(page, '/en/dashboard/old.html');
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
