import type { Page } from '@playwright/test';

interface Opening {
    readonly holdsPage: boolean;
    readonly open: (page: Page) => Promise<void>;
    readonly window: string;
}

export const OPENINGS: readonly (readonly [string, Opening])[] = [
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
