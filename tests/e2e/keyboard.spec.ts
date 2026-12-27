import type { Locator, Page } from '@playwright/test';

import { walkWithTab } from './accessibility';
import {
    type Kind,
    OPEN_TEXT,
    openKind,
    PRIVATE_KINDS,
    PUBLIC_KINDS,
} from './kindsOfPage';
import { answering, expect, test, VISITOR } from './support';

const TABLE_ROWS = 30;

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

for (const { columns, name } of [
    { columns: 14, name: 'that scrolls by itself' },
    { columns: 2, name: 'that scrolls with its page' },
]) {
    test(`Shift+Tab shows every link of a table ${name} below its head`, async ({
        page,
    }) => {
        await answerWithTable(page, columns);
        await page.goto('/research?doc=countries/netherlands');
        const links = page.locator('[data-slot="research-scroll"] tbody a');
        await expect(links).toHaveCount(TABLE_ROWS);

        await links.last().focus();
        for (let row = TABLE_ROWS; row > 1; row -= 1) {
            expect(
                await hiddenUnder(page.locator('*:focus'), 'table', 'th'),
            ).toBeLessThanOrEqual(0);
            await page.keyboard.press('Shift+Tab');
        }
    });
}

test('the arrow keys show every chapter of the outline below the name of its part', async ({
    page,
}) => {
    await page.setViewportSize({ height: 420, width: 1280 });
    await page.goto('/dashboard');
    await expect(
        page.locator('#chapters [data-planned]').first(),
    ).toBeVisible();
    await page.keyboard.press('ControlOrMeta+j');
    const chapters = page.locator('#outline-chapters');
    const active = chapters.locator('[aria-selected="true"]');
    await expect(active).toBeVisible();

    const count = await chapters.getByRole('option').count();
    for (const key of ['ArrowDown', 'ArrowUp']) {
        for (let step = 1; step < count; step += 1) {
            await page.keyboard.press(key);
            await expect
                .poll(() => hiddenUnder(active, '[role="group"]', '.sticky'))
                .toBeLessThanOrEqual(0);
        }
    }
});

async function answerWithTable(page: Page, columns: number): Promise<void> {
    const cells = Array.from({ length: columns }, (_, index) => index + 1);
    const row = (texts: readonly string[]) => `| ${texts.join(' | ')} |`;
    const lines = Array.from({ length: TABLE_ROWS }, (_, index) =>
        row(
            cells.map((cell) =>
                cell === 1
                    ? `[منبع ${String(index)}](https://example.org/${String(index)})`
                    : 'متن کوتاه',
            ),
        ),
    );
    const head = cells.map((cell) =>
        cell === 1 ? 'سرستونی که در چند سطر می‌نشیند' : 'ستون',
    );
    await page.route(
        '**/api/research/document?*',
        answering(async (route) => {
            const response = await route.fetch();
            const answered = (await response.json()) as object;
            await route.fulfill({
                json: {
                    ...answered,
                    body: [
                        '# جدول',
                        '',
                        row(head),
                        row(cells.map(() => '---')),
                        ...lines,
                        '',
                    ].join('\n'),
                },
                response,
            });
        }),
    );
}

function hiddenUnder(
    part: Locator,
    around: string,
    bar: string,
): Promise<number> {
    return part.evaluate(
        (element, names) => {
            const above = element
                .closest(names.around)
                ?.querySelector(names.bar);
            if (!above) return 0;
            return (
                above.getBoundingClientRect().bottom -
                element.getBoundingClientRect().top
            );
        },
        { around, bar },
    );
}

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
