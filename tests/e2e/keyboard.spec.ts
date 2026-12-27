import { walkWithTab } from './accessibility';
import {
    type Kind,
    OPEN_TEXT,
    openKind,
    PRIVATE_KINDS,
    PUBLIC_KINDS,
} from './kindsOfPage';
import { expect, test, VISITOR } from './support';

test.use({ trace: 'off' });

test.describe('for a visitor', () => {
    test.use({ storageState: VISITOR });

    walk(PUBLIC_KINDS);
});

walk(PRIVATE_KINDS);

test('Escape and then Tab leave the open text, where Tab indents', async ({
    page,
}) => {
    await openKind(page, OPEN_TEXT);
    const text = page.locator('.cm-content');
    await text.click();
    await expect(text).toBeFocused();

    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');

    await expect(text).not.toBeFocused();
    await expect(page.locator('*:focus')).toBeVisible();
});

function walk(kinds: readonly Kind[]): void {
    for (const kind of kinds) {
        test(`Tab reaches every part of ${kind.name}`, async ({ page }) => {
            test.slow();
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await openKind(page, kind);

            await walkWithTab(page);
        });
    }
}
