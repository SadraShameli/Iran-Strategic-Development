import type { Locator, Page } from '@playwright/test';

import { expect, test } from './support';

test.use({
    launchOptions: {
        args: ['--disable-smooth-scrolling'],
        ignoreDefaultArgs: ['--hide-scrollbars'],
    },
    viewport: { height: 700, width: 1280 },
});

function placesIn(page: Page) {
    return page.evaluate(() =>
        ['[data-slot="sidebar-container"]', 'main', 'main header'].map(
            (part) => {
                const box = document
                    .querySelector(part)
                    ?.getBoundingClientRect();
                return box && [box.left, box.right];
            },
        ),
    );
}

function barOf(page: Page) {
    return page.evaluate(() => ({
        isShown: getComputedStyle(document.body).overflowY === 'visible',
        room: innerWidth - document.documentElement.clientWidth,
    }));
}

function isMoving(element: Locator): Promise<boolean> {
    return element.evaluate((shown) =>
        shown.getAnimations().some(({ playState }) => playState === 'running'),
    );
}

async function turnWheel(page: Page): Promise<void> {
    const turned = page.evaluate(
        () =>
            new Promise<void>((resolve) => {
                const afterDrawing = () => {
                    requestAnimationFrame(() => {
                        requestAnimationFrame(() => {
                            resolve();
                        });
                    });
                };
                addEventListener('wheel', afterDrawing, {
                    capture: true,
                    once: true,
                    passive: true,
                });
            }),
    );
    await page.mouse.wheel(0, 600);
    await turned;
}

for (const address of ['/dashboard', '/en/dashboard']) {
    test(`nothing moves on ${address} and the bar stays when a list or a window opens`, async ({
        page,
    }) => {
        await page.goto(address);
        const lists = page.locator('main [role="combobox"]');
        await expect(lists.first()).toBeVisible();
        const bar = await barOf(page);
        expect(bar.isShown).toBe(true);
        expect(bar.room).toBeGreaterThan(0);
        const before = await placesIn(page);

        await lists.first().click();
        await expect(page.getByRole('listbox')).toBeVisible();
        expect(await placesIn(page)).toEqual(before);
        expect(await barOf(page)).toEqual(bar);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('listbox')).toBeHidden();

        await page.keyboard.press('ControlOrMeta+k');
        await expect(page.getByRole('dialog')).toBeVisible();
        expect(await placesIn(page)).toEqual(before);
        expect(await barOf(page)).toEqual(bar);
    });
}

interface Opening {
    readonly holdsPage: boolean;
    readonly open: (page: Page) => Promise<void>;
    readonly window: string;
}

const OPENINGS: readonly (readonly [string, Opening])[] = [
    [
        'a list of choices',
        {
            holdsPage: true,
            open: (page) =>
                page.locator('main [role="combobox"]').first().click(),
            window: '[data-slot="select-content"]',
        },
    ],
    [
        'a menu',
        {
            holdsPage: false,
            open: (page) =>
                page.locator('[data-sidebar="footer"] button').first().click(),
            window: '[data-slot="dropdown-menu-content"]',
        },
    ],
    [
        'a note at a button',
        {
            holdsPage: false,
            open: (page) => page.locator('header button[data-tone]').click(),
            window: '[data-slot="popover-content"]',
        },
    ],
    [
        'the search window',
        {
            holdsPage: true,
            open: (page) => page.keyboard.press('ControlOrMeta+k'),
            window: '[data-slot="dialog-content"]',
        },
    ],
    [
        'a window with nothing to scroll',
        {
            holdsPage: true,
            open: (page) =>
                page.getByRole('button', { exact: true, name: 'Add' }).click(),
            window: '[data-slot="dialog-content"]',
        },
    ],
    [
        'a question',
        {
            holdsPage: true,
            open: async (page) => {
                const row = page.locator('[data-outline-key^="chapter-"]');
                await row.first().hover();
                await row
                    .first()
                    .getByRole('button', { name: /^More actions for/u })
                    .click();
                await page
                    .getByRole('menuitem', { name: 'Take out of the book…' })
                    .click();
            },
            window: '[data-slot="alert-dialog-content"]',
        },
    ],
    [
        'the sidebar of a phone',
        {
            holdsPage: true,
            open: async (page) => {
                await page.setViewportSize({ height: 700, width: 600 });
                await page
                    .getByRole('button', { name: 'Show or hide the sidebar' })
                    .click();
            },
            window: '[data-slot="sheet-content"], [data-mobile="true"]',
        },
    ],
];

for (const [name, { holdsPage, open, window }] of OPENINGS) {
    test(`the page behind ${name} stays where it is`, async ({ page }) => {
        await page.goto('/en/dashboard');
        await expect(
            page.locator('main [role="combobox"]').first(),
        ).toBeVisible();
        await open(page);
        const opened = page.locator(window).last();
        await expect(opened).toBeVisible();
        await expect.poll(() => isMoving(opened)).toBe(false);
        const bar = await barOf(page);
        expect(bar.isShown).toBe(true);
        expect(bar.room).toBeGreaterThan(0);

        await opened.evaluate((element) => {
            const button = element.querySelector<HTMLElement>(
                'button, [role="menuitem"], [role="option"]',
            );
            button?.focus();
        });
        await page.keyboard.press('PageDown');
        const box = await opened.boundingBox();
        if (!box) throw new Error(`${name} is not shown`);
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await turnWheel(page);
        if (holdsPage) {
            await page.mouse.move(590, 690);
            await turnWheel(page);
        }

        expect(await page.evaluate(() => scrollY)).toBe(0);
    });
}

test('a page that scrolls is as wide as a page that does not', async ({
    page,
}) => {
    await page.goto('/en/dashboard');
    await expect(page.locator('main [role="combobox"]').first()).toBeVisible();
    const [, wide] = await placesIn(page);

    await page.locator('a[href="/en/book"]').first().click();
    await expect(page).toHaveURL(/\/en\/book/u);
    await expect(
        page.getByRole('toolbar', { name: 'Book tools' }),
    ).toBeVisible();

    const [, narrow] = await placesIn(page);
    expect(narrow).toEqual(wide);
});

for (const language of ['', '/en', '/nl']) {
    test(`the name and the links of the header stay apart at 1024 pixels in ${language || 'Persian'}`, async ({
        page,
    }) => {
        await page.setViewportSize({ height: 760, width: 1024 });
        await page.goto(language || '/');
        const boxOf = async (part: string) => {
            const box = await page.locator(part).first().boundingBox();
            if (!box) throw new Error(`${part} is not shown`);
            return box;
        };
        const name = await boxOf('header a:has(svg)');
        const links = await boxOf('header nav');

        const isApart =
            name.x + name.width <= links.x || links.x + links.width <= name.x;
        expect(isApart).toBe(true);
    });
}
