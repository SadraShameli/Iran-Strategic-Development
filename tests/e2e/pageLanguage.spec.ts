import type { Page } from '@playwright/test';
import { persianOutside } from '~tests/stubs/persianOutside';
import { STALE_REFERENCE } from '~tests/stubs/sampleBook';
import { translatedSnapshot } from '~tests/unit/components/fixtures';

import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';
import { isolated } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { type Messages, messagesIn } from '~/lib/i18n/messages';

import { answering, expect, SNAPSHOT, test } from './support';

interface Scene {
    readonly name: string;
    readonly open?: (page: Page, texts: Messages) => Promise<void>;
    readonly path: string;
    readonly shown: string;
}

const DIALOG = '[role="dialog"], [role="alertdialog"]';
const TEXT = `/edit?${new URLSearchParams({ file: STALE_REFERENCE.file }).toString()}`;
const SEARCHED = 'خاک';
const LANGUAGES = [Locale.English, Locale.Dutch];

const inMenuOf =
    (entry: string, action: (menu: Messages['editor']['menu']) => string) =>
    async (page: Page, { editor }: Messages) => {
        const row = page.locator(`[data-outline-key="${entry}"]`);
        await row.hover();
        await row.locator('[data-row-actions]').first().click();
        await page
            .getByRole('menuitem', { exact: true, name: action(editor.menu) })
            .click();
    };

const SCENES: readonly Scene[] = [
    { name: 'the overview', path: '/dashboard', shown: '[data-row="note-1"]' },
    {
        name: 'the outline',
        open: (page) => page.keyboard.press('ControlOrMeta+j'),
        path: '/dashboard',
        shown: `${DIALOG} [role="option"]`,
    },
    { name: 'the choice of a text', path: '/edit', shown: '[cmdk-item]' },
    {
        name: 'the editor with an open text',
        path: TEXT,
        shown: '.cm-content .cm-line',
    },
    {
        name: 'the history of a text',
        open: async (page, { editor }) => {
            await page.locator('.cm-content .cm-line').first().waitFor();
            await page
                .getByRole('button', { name: editor.toolbar.history })
                .click();
        },
        path: TEXT,
        shown: '[role="dialog"] ol li',
    },
    {
        name: 'the window that renames a chapter',
        open: inMenuOf('chapter-5', ({ rename }) => rename),
        path: '/edit',
        shown: DIALOG,
    },
    {
        name: 'the window that renames a note',
        open: inMenuOf('note-1', ({ rename }) => rename),
        path: '/edit',
        shown: DIALOG,
    },
    {
        name: 'the window that moves a chapter',
        open: async (page, texts) => {
            await inMenuOf('chapter-5', ({ move }) => move)(page, texts);
            await page.locator(`${DIALOG} [role="combobox"]`).last().click();
        },
        path: '/edit',
        shown: '[role="listbox"] [role="option"]',
    },
    {
        name: 'the window that adds an entry',
        open: inMenuOf('part-1', ({ addAfter }) => addAfter),
        path: '/edit',
        shown: DIALOG,
    },
    {
        name: 'the question that takes a chapter out',
        open: inMenuOf('chapter-5', ({ remove }) => remove),
        path: '/edit',
        shown: DIALOG,
    },
    {
        name: 'the question that starts a chapter',
        open: inMenuOf('chapter-3', ({ start }) => start),
        path: '/edit',
        shown: DIALOG,
    },
    {
        name: 'the search',
        path: `/search?q=${encodeURIComponent(SEARCHED)}`,
        shown: '[role="option"] mark',
    },
    {
        name: 'the quick search',
        open: async (page) => {
            await page.locator('[data-row]').first().waitFor();
            await page.keyboard.press('ControlOrMeta+k');
        },
        path: '/dashboard',
        shown: `${DIALOG} [cmdk-item]`,
    },
];

async function openScene(
    page: Page,
    { open, path, shown }: Scene,
    locale: Locale,
): Promise<string[]> {
    await page.goto(localizedPath(path, locale));
    await page.locator('[data-outline-key="note-1"]').waitFor();
    await open?.(page, messagesIn(locale));
    await expect(page.locator(shown).first()).toBeVisible();
    return page.locator('html').evaluate(persianOutside);
}

for (const locale of LANGUAGES) {
    for (const scene of SCENES) {
        test(`${scene.name} speaks ${locale} about a translated book`, async ({
            book,
            page,
        }) => {
            await page.route(
                `**${SNAPSHOT}`,
                answering(async (route) => {
                    const response = await route.fetch();
                    const snapshot = bookSnapshotSchema.parse(
                        await response.json(),
                    );
                    await route.fulfill({
                        json: translatedSnapshot(snapshot),
                        response,
                    });
                }),
            );
            const quoted = book.chapters
                .concat(book.notes.map((note) => ({ ...note, part: null })))
                .flatMap(({ sections }) => sections.map(({ title }) => title))
                .concat(isolated(SEARCHED));

            const found = await openScene(page, scene, locale);

            expect(
                found.filter(
                    (text) => !quoted.some((words) => text.includes(words)),
                ),
            ).toEqual([]);
        });

        test(`${scene.name} marks the Persian titles in ${locale}`, async ({
            page,
        }) => {
            const found = await openScene(page, scene, locale);

            expect(found.filter((text) => !/^[\w-]+=/u.test(text))).toEqual([]);
            expect(found.filter((text) => /فصل|بخش/u.test(text))).toEqual([]);
        });
    }
}
