import type { Locator, Page } from '@playwright/test';

import { expect, openBook, required, test } from './support';

test.use({ viewport: { height: 900, width: 1440 } });

async function openChapters(page: Page) {
    await page.goto('/en/dashboard');
    const card = page.locator('#chapters');
    const row = card.locator('tbody tr[data-planned="false"]').first();
    await row.scrollIntoViewIfNeeded();
    return {
        card,
        dots: row.getByRole('button', { name: /^More actions/u }),
        edit: row.getByRole('link', { name: /^Edit/u }),
    };
}

function openTooltip(page: Page): Locator {
    return page.locator(
        '[data-slot="tooltip-content"]:not([data-state="closed"])',
    );
}

async function pointAt(page: Page, target: Locator): Promise<void> {
    const box = required(await target.boundingBox());
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
        steps: 3,
    });
}

test('a button under an open tooltip takes the first click', async ({
    page,
}) => {
    await openBook(page, '?page=2');
    const level = page.getByRole('button', { name: 'Zoom level' });
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(level).toHaveText(/\d+%/u);
    const before = await level.innerText();

    await pointAt(
        page,
        page.getByRole('button', { name: 'Show or hide the sidebar' }),
    );
    await expect(openTooltip(page)).toContainText('Show or hide the sidebar');
    await pointAt(page, page.getByRole('button', { name: 'Zoom out' }));
    await page.mouse.down();
    await page.mouse.up();

    await expect(level).not.toHaveText(before);
});

test('a quick move shows the tooltip of the button that is reached', async ({
    page,
}) => {
    const { dots, edit } = await openChapters(page);

    await pointAt(page, edit);
    await expect(openTooltip(page)).toHaveText('Edit');
    await pointAt(page, dots);

    await expect(openTooltip(page)).toHaveCount(1);
    await expect(openTooltip(page)).toContainText('More actions');

    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(openTooltip(page)).toHaveCount(0);
});

test('a button that is switched off explains itself and lets go', async ({
    page,
}) => {
    const { card } = await openChapters(page);
    const previous = card.getByRole('button', { name: 'Previous page' });
    await previous.scrollIntoViewIfNeeded();
    await expect(previous).toBeDisabled();

    await pointAt(page, previous);
    await expect(openTooltip(page)).toHaveText('Previous page');

    await page.mouse.move(2, 2);
    await expect(openTooltip(page)).toHaveCount(0);
});

test('the keyboard shows a tooltip that gives way to the menu', async ({
    page,
}) => {
    const { card, dots } = await openChapters(page);
    await card.getByRole('textbox', { name: 'Search chapters…' }).click();

    await dots.evaluate((button: HTMLElement) => {
        button.focus({ focusVisible: true });
    });
    await expect(openTooltip(page)).toContainText('More actions');
    await page.keyboard.press('Enter');

    await expect(page.getByRole('menu')).toBeVisible();
    await expect(openTooltip(page)).toHaveCount(0);
});
