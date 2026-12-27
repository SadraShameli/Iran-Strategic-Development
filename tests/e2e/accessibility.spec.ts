import type { Page } from '@playwright/test';
import { STALE_REFERENCE } from '~tests/stubs/sampleBook';

import { Locale } from '~/lib/i18n/Locale';

import { expectAccessible } from './accessibility';
import {
    type Kind,
    OPEN_TEXT,
    openKind,
    PRIVATE_KINDS,
    PUBLIC_KINDS,
} from './kindsOfPage';
import { OPENINGS } from './openings';
import { editHref, expect, openBook, test, VISITOR } from './support';

type Theme = 'dark' | 'light';

const LANGUAGES = [Locale.Persian, Locale.Dutch];
const SCREENS = [
    { height: 844, width: 390 },
    { height: 900, width: 1440 },
];
const THEMES: readonly Theme[] = ['light', 'dark'];

async function showTheme(page: Page, colorScheme: Theme): Promise<void> {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
}

function tryKind(kind: Kind): void {
    for (const locale of LANGUAGES) {
        for (const theme of THEMES) {
            for (const viewport of SCREENS) {
                test(`${kind.name} is accessible in ${locale}, ${theme}, ${String(viewport.width)} wide`, async ({
                    page,
                }) => {
                    await page.setViewportSize(viewport);
                    await showTheme(page, theme);
                    await openKind(page, kind, locale);

                    await expectAccessible(page);
                });
            }
        }
    }
}

test.describe('for a visitor', () => {
    test.use({ storageState: VISITOR });

    for (const kind of PUBLIC_KINDS) tryKind(kind);

    for (const theme of THEMES) {
        test(`the menus of the header are accessible, ${theme}`, async ({
            page,
        }) => {
            await page.setViewportSize({ height: 844, width: 390 });
            await showTheme(page, theme);
            await page.goto('/en');
            for (const name of ['Menu', 'Account and settings']) {
                await page.getByRole('button', { exact: true, name }).click();
                await expect(page.getByRole('menu')).toBeVisible();

                await expectAccessible(page, {
                    within: '[data-slot="dropdown-menu-content"]',
                });
                await page.keyboard.press('Escape');
                await expect(page.getByRole('menu')).toBeHidden();
            }
        });
    }
});

for (const kind of [...PRIVATE_KINDS, OPEN_TEXT]) tryKind(kind);

for (const theme of THEMES) {
    for (const [name, { open, window }] of OPENINGS) {
        test(`${name} is accessible, ${theme}`, async ({ page }) => {
            await showTheme(page, theme);
            await page.goto('/en/dashboard');
            await expect(
                page.locator('main [role="combobox"]').first(),
            ).toBeVisible();
            await open(page);
            await expect(page.locator(window).last()).toBeVisible();

            await expectAccessible(page, { within: window });
        });
    }

    test(`the outline of the book is accessible, ${theme}`, async ({
        page,
    }) => {
        await showTheme(page, theme);
        await openBook(page, '?page=3');
        await page.keyboard.press('ControlOrMeta+j');
        await expect(
            page.getByRole('listbox', { name: 'Chapters' }),
        ).toBeVisible();

        await expectAccessible(page, {
            within: '[data-slot="dialog-content"]',
        });
    });

    test(`the shortcuts of the book are accessible, ${theme}`, async ({
        page,
    }) => {
        await showTheme(page, theme);
        await openBook(page, '?page=3');
        await page.keyboard.press('Shift+?');
        await expect(
            page.getByRole('dialog', { name: 'Keyboard shortcuts' }),
        ).toBeVisible();

        await expectAccessible(page, {
            within: '[data-slot="dialog-content"]',
        });
    });

    test(`the history of a text is accessible, ${theme}`, async ({ page }) => {
        await showTheme(page, theme);
        await page.goto(editHref(STALE_REFERENCE.file));
        await page.getByRole('button', { name: 'History' }).click();
        await expect(
            page.getByRole('list', { name: 'Versions' }),
        ).toBeVisible();

        await expectAccessible(page, {
            within: '[data-slot="sheet-content"]',
        });
    });
}
