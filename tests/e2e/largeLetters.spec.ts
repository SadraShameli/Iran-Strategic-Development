import { expect, test } from './support';
import { tryWidths } from './widths';

test.use({
    launchOptions: {
        args: [
            '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4,defaultFontSize=32',
        ],
    },
});

tryWidths(32);

for (const width of [900, 1280, 1700]) {
    test(`a research document has room for its text at ${String(width)} pixels`, async ({
        page,
    }) => {
        await page.setViewportSize({ height: 900, width });
        await page.goto('/research?doc=countries/netherlands');

        const text = page.locator('[data-slot="research-scroll"] p').first();
        await expect(text).toBeVisible();
        const box = await text.boundingBox();
        expect(box?.width).toBeGreaterThan(500);
    });
}

test('the button of the sidebar opens it on a screen that is narrow for the letters', async ({
    page,
}) => {
    await page.setViewportSize({ height: 900, width: 900 });
    await page.goto('/en/dashboard');

    await page
        .getByRole('button', { name: 'Show or hide the sidebar' })
        .click();

    await expect(page.locator('[data-mobile="true"]')).toBeVisible();
});
