import type { Page } from '@playwright/test';

import { expect, test } from './support';

const VIEWPORT = { height: 900, width: 1440 };

test.use({ locale: 'en-US', viewport: VIEWPORT });

async function chooseLanguage(page: Page, name: string): Promise<void> {
    await page.getByRole('button', { name: 'حساب و تنظیمات' }).click();
    await page.getByRole('menuitem', { name: /^زبان/u }).click();
    await page.getByRole('menuitemradio', { name }).click();
}

test('the front page is Persian for everyone and English one menu away', async ({
    page,
    problems,
}) => {
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'fa');
    await expect(html).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'نظام آموزشی',
    );

    await chooseLanguage(page, 'English');

    await expect(page).toHaveURL(/\/en$/u);
    await expect(html).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'A national plan to reform',
    );
    expect(problems).toEqual([]);
});

test('the dashboard mirrors in Persian and keeps the page when the language changes', async ({
    page,
}) => {
    await page.goto('/book?page=3');
    const sidebar = page.locator('[data-slot="sidebar-container"]');
    await expect(sidebar).toBeVisible();
    const mirrored = await sidebar.boundingBox();
    expect(mirrored && mirrored.x + mirrored.width).toBeCloseTo(
        VIEWPORT.width,
        0,
    );

    await chooseLanguage(page, 'English');

    await expect(page).toHaveURL(/\/en\/book\?page=3$/u);
    await expect(sidebar).toBeVisible();
    const straight = await sidebar.boundingBox();
    expect(straight?.x).toBeCloseTo(0, 0);
});

test('a message in the making survives a change of language', async ({
    page,
}) => {
    const typed = [
        ['name', 'پروانه Jansen'],
        ['email', 'reader@example.org'],
        ['message', 'سلام،\nI have a question: 50% < 60%?'],
    ] as const;
    await page.goto('/contact');
    const field = (name: string) =>
        page.locator(`main :is(input, textarea)[name="${name}"]`);
    for (const [name, text] of typed) await field(name).fill(text);

    await chooseLanguage(page, 'Nederlands');

    await expect(page).toHaveURL(/\/nl\/contact$/u);
    await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
    for (const [name, text] of typed) {
        await expect(field(name)).toHaveValue(text);
    }
    await page.reload();
    await expect(field('message')).toHaveValue('');
});

test('Dutch is one menu away too and reads from left to right', async ({
    page,
    problems,
}) => {
    await page.goto('/contact');
    await chooseLanguage(page, 'Nederlands');

    await expect(page).toHaveURL(/\/nl\/contact$/u);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'nl');
    await expect(html).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Neem contact op',
    );
    await page.goto('/nl');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'Een nationaal hervormingsplan',
    );
    expect(problems).toEqual([]);
});

test('no page scrolls sideways on a phone', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    for (const path of [
        '/',
        '/en',
        '/contact',
        '/login',
        '/dashboard',
        '/en/search',
        '/en/research',
        '/nl',
        '/nl/contact',
        '/nl/inloggen',
        '/nl/overzicht',
        '/nl/boek',
        '/nl/bewerken',
        '/nl/onderzoek',
        '/nl/zoeken',
    ]) {
        await page.goto(path);
        const overflow = await page.evaluate(
            () =>
                globalThis.document.documentElement.scrollWidth -
                globalThis.innerWidth,
        );
        expect(overflow, path).toBeLessThanOrEqual(0);
    }
});

test('the steps of every cycle fit on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ height: 640, width: 320 });
    for (const path of ['/', '/en', '/nl']) {
        await page.goto(path);
        const cycles = await page.getByRole('tab').all();
        for (const cycle of cycles) {
            await cycle.click();
            await expect(cycle).toHaveAttribute('aria-selected', 'true');
            const overflow = await page.evaluate(
                () =>
                    globalThis.document.documentElement.scrollWidth -
                    globalThis.innerWidth,
            );
            expect(overflow, path).toBeLessThanOrEqual(0);
        }
    }
});

test('every country fits between the header and the buttons', async ({
    page,
}) => {
    for (const viewport of [
        { height: 640, width: 320 },
        { height: 768, width: 1024 },
        { height: 768, width: 1366 },
    ]) {
        await page.setViewportSize(viewport);
        for (const path of ['/', '/en', '/nl']) {
            await page.goto(path);
            const room = await page
                .locator('[data-story="lands"] > div')
                .evaluate((stage) => {
                    const edge = (selector: string) =>
                        [...stage.querySelectorAll(selector)].map((element) =>
                            element.getBoundingClientRect(),
                        );
                    const screen = stage.getBoundingClientRect();
                    const [heading] = edge('h2');
                    const button = edge('button').find(
                        ({ height }) => height > 0,
                    );
                    const [list] = edge('ul');
                    const items = edge('.front-country');
                    const cards = edge('.front-country > div');
                    const tallest = Math.max(
                        ...cards.map(
                            ({ bottom }, index) =>
                                bottom - (items[index]?.top ?? 0),
                        ),
                    );
                    const cutWords = [
                        ...stage.querySelectorAll(':scope .front-country p'),
                    ]
                        .filter((text) => text.scrollWidth > text.clientWidth)
                        .map((text) => text.textContent);
                    return {
                        aboveButtons:
                            (button?.top ?? 0) - (list?.top ?? 0) - tallest,
                        belowButtons: screen.bottom - (button?.bottom ?? 0),
                        belowHeader: (heading?.top ?? 0) - screen.top - 64,
                        cutWords,
                    };
                });
            const where = `${path} at ${String(viewport.width)} px`;
            expect(room.cutWords, where).toEqual([]);
            expect(room.aboveButtons, where).toBeGreaterThanOrEqual(0);
            expect(room.belowButtons, where).toBeGreaterThanOrEqual(0);
            expect(room.belowHeader, where).toBeGreaterThanOrEqual(0);
        }
    }
});

test('the seven verbs are whole where the list has the room', async ({
    page,
}) => {
    for (const path of ['/', '/en', '/nl']) {
        await page.goto(path);
        for (const viewport of [
            { height: 844, width: 390 },
            { height: 915, width: 412 },
            { height: 932, width: 430 },
            { height: 1024, width: 768 },
        ]) {
            await page.setViewportSize(viewport);
            const room = await page
                .locator('.front-window')
                .evaluate((frame) => {
                    const box = frame.getBoundingClientRect();
                    const verbs = [
                        ...frame.querySelectorAll(':scope .front-verb > span'),
                    ].map((verb) => verb.getBoundingClientRect());
                    return {
                        above: (verbs[0]?.top ?? 0) - box.top,
                        below: box.bottom - (verbs.at(-1)?.bottom ?? 0),
                    };
                });
            const where = `${path} at ${String(viewport.width)} px`;
            expect(room.above, where).toBeGreaterThanOrEqual(0);
            expect(room.below, where).toBeGreaterThanOrEqual(0);
        }
    }
});

test('the pages of the PDF are named in the language of the page', async ({
    page,
}) => {
    for (const [path, name] of [
        ['/book?page=3', 'صفحه ۳'],
        ['/nl/boek?page=3', 'Pagina 3'],
    ] as const) {
        await page.goto(path);
        await expect(
            page.getByRole('region', { exact: true, name }),
        ).toBeVisible();
    }
});

test('the story stands still for readers who ask for less motion', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en');
    const cycle = page.getByRole('button', { name: 'Continue the cycle' });
    await cycle.scrollIntoViewIfNeeded();
    await expect(cycle).toBeVisible();
    const stop = page.getByRole('button', { name: 'Stop the cycle' });
    await expect(stop).toHaveCount(0);

    await cycle.click();

    await expect(stop).toBeVisible();
    await expect(cycle).toHaveCount(0);
});

test('an unknown address answers in the language of the page', async ({
    page,
}) => {
    const persian = await page.goto('/nothing-here');
    expect(persian?.status()).toBe(404);
    await expect(
        page.getByRole('heading', { name: 'این صفحه وجود ندارد' }),
    ).toBeVisible();
    await page.goto('/en/nothing-here');
    await expect(
        page.getByRole('heading', { name: 'This page does not exist' }),
    ).toBeVisible();
    await page.goto('/nl/nothing-here');
    await expect(
        page.getByRole('heading', { name: 'Deze pagina bestaat niet' }),
    ).toBeVisible();
});

test('a phone reaches every section from the menu', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await page.goto('/en');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('menuitem', { name: 'Plan' }).click();
    await expect(page).toHaveURL(/#plan$/u);
    await expect(
        page.getByRole('heading', { name: 'The plan is built on research' }),
    ).toBeInViewport();
});
