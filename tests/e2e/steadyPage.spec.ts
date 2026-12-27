import type { Page } from '@playwright/test';

import { expect, test } from './support';

test.use({
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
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

for (const address of ['/dashboard', '/en/dashboard']) {
    test(`nothing moves on ${address} when a list or a window opens`, async ({
        page,
    }) => {
        await page.goto(address);
        const lists = page.locator('main [role="combobox"]');
        await expect(lists.first()).toBeVisible();
        expect(
            await page.evaluate(
                () => innerWidth - document.documentElement.clientWidth,
            ),
        ).toBeGreaterThan(0);
        const before = await placesIn(page);

        await lists.first().click();
        await expect(page.getByRole('listbox')).toBeVisible();
        expect(await placesIn(page)).toEqual(before);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('listbox')).toBeHidden();

        await page.keyboard.press('ControlOrMeta+k');
        await expect(page.getByRole('dialog')).toBeVisible();
        expect(await placesIn(page)).toEqual(before);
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
