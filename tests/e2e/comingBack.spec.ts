import type { Page } from '@playwright/test';

import { MEMBER } from './sampleSite';
import { expect, openBook, pageInput, test, VISITOR } from './support';

const PAST_EVERY_DELAY_MS = 1000;
const WORD = 'خاک';

async function openPhoneSidebar(page: Page): Promise<void> {
    await page
        .getByRole('button', { name: 'Show or hide the sidebar' })
        .click();
}

test('a search is as it was left after a look in the book', async ({
    page,
}) => {
    const address = `/en/search?q=${encodeURIComponent(WORD)}&page=2&size=10`;
    await page.setViewportSize({ height: 600, width: 1280 });
    await page.goto(address);
    const results = page.getByRole('listbox', { name: 'Search results' });
    const hit = results.getByRole('option').nth(6);
    await hit.scrollIntoViewIfNeeded();
    await expect
        .poll(() =>
            page.evaluate(() => JSON.stringify(globalThis.history.state)),
        )
        .toContain('"book-search"');
    const text = await hit.innerText();
    const scrolled = await page.evaluate(() => globalThis.scrollY);
    const searched = page.url();
    expect(scrolled).toBeGreaterThan(0);

    await hit.click();
    await expect(page).toHaveURL(/\/en\/book\?page=\d+&q=/u);
    await expect(
        page
            .getByRole('toolbar', { name: 'Search highlights' })
            .getByText(/^\d+ of \d+$/u),
    ).toBeVisible({ timeout: 45_000 });
    const opened = await pageInput(page).inputValue();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(pageInput(page)).not.toHaveValue(opened);
    await expect(page).toHaveURL(
        new RegExp(`page=${await pageInput(page).inputValue()}`, 'u'),
    );
    await page.clock.install();
    await page.goBack();

    await expect(page).toHaveURL(searched);
    await expect(
        page.getByRole('combobox', { name: 'Search the book' }),
    ).toHaveValue(WORD);
    await expect(hit).toHaveText(text, { useInnerText: true });
    await expect
        .poll(async () =>
            Math.abs(
                (await page.evaluate(() => globalThis.scrollY)) - scrolled,
            ),
        )
        .toBeLessThanOrEqual(2);
    await page.clock.runFor(PAST_EVERY_DELAY_MS);
    await expect(hit).toHaveText(text, { useInnerText: true });
    expect(page.url()).toBe(searched);
});

test('the search in the sidebar starts with an empty field', async ({
    page,
}) => {
    await page.goto(`/en/search?q=${encodeURIComponent(WORD)}`);
    const field = page.getByRole('combobox', { name: 'Search the book' });
    await expect(field).toHaveValue(WORD);
    const pages = page.locator('[data-slot="sidebar-container"]');

    await pages.getByRole('link', { exact: true, name: 'Overview' }).click();
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await pages.getByRole('link', { exact: true, name: 'Search' }).click();

    await expect(page).toHaveURL(/\/en\/search$/u);
    await expect(field).toHaveValue('');
});

test('the public pages and the workspace keep their own styles', async ({
    page,
}) => {
    const styles = () =>
        page.evaluate(() => {
            const { backgroundColor, scrollBehavior, scrollPaddingTop } =
                getComputedStyle(document.documentElement);
            return { backgroundColor, scrollBehavior, scrollPaddingTop };
        });
    await page.goto('/en/dashboard');
    const workspace = await styles();
    await page.goto('/en');
    const front = await styles();
    expect(front).not.toEqual(workspace);

    await page.getByRole('button', { name: 'Account and settings' }).click();
    await page.getByRole('menuitem', { name: 'Workspace' }).click();
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    expect(await styles()).toEqual(workspace);

    await page.goBack();
    await expect(page).toHaveURL(/\/en$/u);
    expect(await styles()).toEqual(front);
});

test('a window left open on one page does not tint the next', async ({
    page,
}) => {
    const ground = () =>
        page.evaluate(
            () => getComputedStyle(document.documentElement).backgroundColor,
        );
    await page.setViewportSize({ height: 800, width: 600 });
    await page.goto('/en');
    const front = await ground();
    await page.getByRole('button', { name: 'Account and settings' }).click();
    await page.getByRole('menuitem', { name: 'Workspace' }).click();
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await openPhoneSidebar(page);
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.goBack();

    await expect(page).toHaveURL(/\/en$/u);
    await expect.poll(ground).toBe(front);
});

test('a page that failed to load does not change the frame of the next', async ({
    page,
}) => {
    const headerHeight = () =>
        page
            .locator('[data-slot="sidebar-inset"]')
            .evaluate((frame) =>
                getComputedStyle(frame).getPropertyValue('--header-height'),
            );
    await page.goto('/en/dashboard');
    const usual = await headerHeight();
    await page.route('**/api/research/index', (route) =>
        route.fulfill({ json: { error: 'broken' }, status: 500 }),
    );
    await page.locator('a[href="/en/research"]').first().click();
    await expect(page.locator('[data-slot="failed-load"]')).toBeVisible();

    await page.route('**/api/book/snapshot', (route) => route.abort());
    await page.locator('a[href="/en/dashboard"]').first().click();

    await expect(page.locator('[data-slot="connection-bar"]')).toBeVisible({
        timeout: 20_000,
    });
    expect(await headerHeight()).not.toBe(usual);
});

test('the book draws its pages again after a look elsewhere', async ({
    page,
}) => {
    await openBook(page, '?page=3');
    await page
        .locator('[data-slot="sidebar-container"]')
        .getByRole('link', { exact: true, name: 'Overview' })
        .click();
    await expect(page).toHaveURL(/\/en\/dashboard$/u);

    await page.goBack();

    await expect(
        page.getByTestId('book-viewer').locator('.page canvas').first(),
    ).toBeVisible({ timeout: 45_000 });
    await expect(pageInput(page)).toHaveValue('3');
    await page.getByRole('button', { name: 'Previous page' }).click();
    await expect(pageInput(page)).toHaveValue('2');
});

for (const [name, open, width] of [
    ['the sidebar of a phone', openPhoneSidebar, 600],
    [
        'the search window',
        (page: Page) => page.keyboard.press('ControlOrMeta+k'),
        1280,
    ],
    [
        'the outline window',
        (page: Page) => page.keyboard.press('ControlOrMeta+j'),
        1280,
    ],
] as const) {
    test(`${name} does not lie over the page that Back shows`, async ({
        page,
    }) => {
        await page.goto('/en/dashboard');
        await page.locator('a[href="/en/research"]').first().click();
        await page
            .locator('main a[href*="doc=countries/japan"]')
            .first()
            .click();
        await expect(page).toHaveURL(/doc=/u);
        await page.setViewportSize({ height: 800, width });
        const opened = page.getByRole('dialog');

        for (const address of [/\/en\/research$/u, /\/en\/dashboard$/u]) {
            await open(page);
            await expect(opened).toBeVisible();
            await page.goBack();
            await expect(page).toHaveURL(address);
            await expect(opened).toBeHidden();
        }
    });
}

for (const [name, open, role] of [
    [
        'a menu',
        (page: Page) =>
            page.getByRole('button', { name: 'Download or print' }).click(),
        'menu',
    ],
    ['a window', (page: Page) => page.keyboard.press('?'), 'dialog'],
] as const) {
    test(`${name} of the book is closed when the book comes back`, async ({
        page,
    }) => {
        await page.goto('/en/dashboard');
        await page
            .locator('[data-slot="sidebar-container"]')
            .getByRole('link', { exact: true, name: 'Book' })
            .click();
        await expect(
            page.getByTestId('book-viewer').locator('.page canvas').first(),
        ).toBeVisible({ timeout: 45_000 });
        await open(page);
        await expect(page.getByRole(role)).toBeVisible();

        await page.goBack();
        await expect(page).toHaveURL(/\/en\/dashboard$/u);
        await expect(page.getByRole(role)).toBeHidden();
        const seen = await page.evaluateHandle((opened) => {
            const frames: boolean[] = [];
            const look = () => {
                frames.push(
                    [...document.querySelectorAll(opened)].some(
                        (element) => element.getClientRects().length > 0,
                    ),
                );
                requestAnimationFrame(look);
            };
            look();
            return frames;
        }, `[role="${role}"]`);
        await page.goForward();

        await expect(page.getByTestId('book-viewer')).toBeVisible();
        await expect(pageInput(page)).toBeVisible();
        expect(await seen.evaluate((frames) => frames.includes(true))).toBe(
            false,
        );
    });
}

test.describe('without a login', () => {
    test.use({ storageState: VISITOR });

    const toContact = (page: Page) =>
        page.getByRole('banner').getByRole('link', { name: 'Contact' }).click();
    const toLogin = async (page: Page) => {
        await page
            .getByRole('button', { name: 'Account and settings' })
            .click();
        await page.getByRole('menuitem', { name: 'Log in' }).click();
    };

    test('the login keeps the email but not the password', async ({ page }) => {
        await page.goto('/en/login');
        const main = page.getByRole('main');
        const email = main.locator('input[name="email"]');
        const password = main.locator('input[name="password"]');
        await email.fill(MEMBER.email);
        await password.fill(MEMBER.password);

        await toContact(page);
        await expect(page).toHaveURL(/\/en\/contact$/u);
        await page.goBack();

        await expect(page).toHaveURL(/\/en\/login$/u);
        await expect(email).toHaveValue(MEMBER.email);
        await expect(password).toHaveValue('');
    });

    test('the contact page keeps a message until it is sent, and then starts again', async ({
        page,
    }) => {
        await page.route('**/api/contact', (route) =>
            route.fulfill({ json: { sent: true } }),
        );
        await page.goto('/en/contact');
        const field = (name: string) =>
            page
                .getByRole('main')
                .locator(`:is(input, textarea)[name="${name}"]`);
        const typed = [
            ['name', MEMBER.name],
            ['email', MEMBER.email],
            ['message', 'A question about the garden.'],
        ] as const;
        for (const [name, text] of typed) await field(name).fill(text);

        await toLogin(page);
        await expect(page).toHaveURL(/\/en\/login$/u);
        await page.goBack();
        await expect(page).toHaveURL(/\/en\/contact$/u);
        for (const [name, text] of typed) {
            await expect(field(name)).toHaveValue(text);
        }

        await page.getByRole('button', { name: 'Send message' }).click();
        const sent = page.getByRole('heading', {
            name: 'Your message was received',
        });
        await expect(sent).toBeVisible();
        await toLogin(page);
        await expect(page).toHaveURL(/\/en\/login$/u);
        await page.goBack();

        await expect(page).toHaveURL(/\/en\/contact$/u);
        await expect(field('message')).toHaveValue('');
        await expect(sent).toBeHidden();
    });
});
