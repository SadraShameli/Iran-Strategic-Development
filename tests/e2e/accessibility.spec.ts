import type { Page } from '@playwright/test';
import { STALE_REFERENCE } from '~tests/stubs/sampleBook';

import { Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';

import { expectAccessible, walkWithTab } from './accessibility';
import { OPENINGS } from './openings';
import {
    editHref,
    expect,
    openBook,
    test,
    VISIBLE_STAGE,
    VISITOR,
} from './support';

type Theme = 'dark' | 'light';

interface Kind {
    readonly name: string;
    readonly path: string;
    readonly shown: string;
}

const PUBLIC_KINDS: readonly Kind[] = [
    { name: 'the front page', path: '/', shown: '[data-story="plan"]' },
    { name: 'the contact page', path: '/contact', shown: 'main form' },
    { name: 'the login', path: '/login', shown: 'input[name="password"]' },
    { name: 'a missing page', path: '/nothing-here', shown: 'main h1' },
];
const PRIVATE_KINDS: readonly Kind[] = [
    {
        name: 'the overview',
        path: '/dashboard',
        shown: '#chapters tbody tr[data-planned]',
    },
    {
        name: 'the book',
        path: '/book?page=3',
        shown: `${VISIBLE_STAGE} .page canvas`,
    },
    { name: 'the list of texts', path: '/edit', shown: '[cmdk-item]' },
    {
        name: 'the search with results',
        path: `/search?q=${encodeURIComponent('خاک')}`,
        shown: '[role="option"] mark',
    },
    {
        name: 'the research archive',
        path: '/research',
        shown: 'main a[href*="doc="]',
    },
    {
        name: 'a research document',
        path: '/research?doc=countries/netherlands',
        shown: '[data-slot="research-scroll"] p',
    },
    {
        name: 'a missing page of the workspace',
        path: '/book/nowhere',
        shown: 'main a[href]',
    },
];
const OPEN_TEXT: Kind = {
    name: 'the editor with an open text',
    path: `/edit?${new URLSearchParams({ file: STALE_REFERENCE.file }).toString()}`,
    shown: '.cm-content .cm-line',
};
const LANGUAGES = [Locale.Persian, Locale.Dutch];
const SCREENS = [
    { height: 844, width: 390 },
    { height: 900, width: 1440 },
];
const THEMES: readonly Theme[] = ['light', 'dark'];

async function openKind(
    page: Page,
    { path, shown }: Kind,
    locale = Locale.Persian,
): Promise<void> {
    await page.goto(localizedPath(path, locale));
    await expect(page.locator(shown).first()).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('main .appear-late')).toHaveCount(0);
}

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

function walkKinds(kinds: readonly Kind[]): void {
    test.describe('with the keyboard', () => {
        test.use({ trace: 'off' });

        for (const kind of kinds) {
            test(`Tab reaches every part of ${kind.name}`, async ({ page }) => {
                test.slow();
                await page.emulateMedia({ reducedMotion: 'reduce' });
                await openKind(page, kind);

                await walkWithTab(page);
            });
        }
    });
}

test.describe('for a visitor', () => {
    test.use({ storageState: VISITOR });

    for (const kind of PUBLIC_KINDS) tryKind(kind);
    walkKinds(PUBLIC_KINDS);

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
walkKinds(PRIVATE_KINDS);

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
