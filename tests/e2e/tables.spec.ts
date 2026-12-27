import type { Locator, Page } from '@playwright/test';

import { STALE_REFERENCE } from '~tests/stubs/sampleBook';

import { isolated } from '~/lib/i18n/bidi';

import { SAMPLE_DOCUMENTS } from './sampleArchive';
import { editHref, expect, required, staleChapter, test } from './support';

const DOCUMENTS_SIZE = 25;

test.use({ viewport: { height: 1000, width: 1440 } });

function columnHead(table: Locator, name: string): Locator {
    return table.getByRole('columnheader', { name });
}

async function lengthsIn(rows: Locator): Promise<number[]> {
    const cells = await rows
        .locator('td:nth-child(4)')
        .filter({ hasText: /^[\d,]+$/u })
        .allInnerTexts();
    return cells.map((text) => Number(text.replaceAll(',', '')));
}

async function openChapters(page: Page) {
    await page.goto('/en/dashboard');
    const card = page.locator('#chapters');
    const table = card.getByRole('table', { name: 'Chapters' });
    return {
        card,
        rows: table.locator('tbody tr[data-planned]'),
        table,
    };
}

test('the chapters are listed in book order under their parts', async ({
    book,
    page,
}) => {
    const { card, rows, table } = await openChapters(page);

    await expect(rows).toHaveCount(book.chapters.length + book.notes.length);
    await expect(table.locator('tbody tr[data-row^="part-"]')).toHaveCount(
        book.parts.length,
    );
    await expect(rows.first()).toHaveAttribute('data-row', 'chapter-0');
    await expect(card.locator('[data-slot="table-pager"]')).toContainText(
        '1 to 10 of 10',
    );
});

test('searching the chapters reads any spelling and says when nothing matches', async ({
    page,
}) => {
    const { card, rows } = await openChapters(page);
    const search = card.getByRole('textbox', { name: 'Search chapters…' });

    await search.fill('گياهان');
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveAttribute('data-row', 'chapter-5');
    await expect(page).toHaveURL(/chapters-q=/u);

    await search.fill('زیردریایی');
    await expect(card.getByText('Nothing found')).toBeVisible();
    await card.getByRole('button', { name: 'Clear search' }).click();
    await expect(rows).toHaveCount(10);
});

test('the chapters filter by part and state, and removing the filters shows them all again', async ({
    book,
    page,
}) => {
    const { card, rows } = await openChapters(page);

    await card.getByRole('combobox', { name: 'State' }).click();
    await page.getByRole('option', { name: 'Planned' }).click();
    await expect(rows).toHaveCount(
        book.chapters.filter(({ planned }) => planned).length,
    );
    await card.getByRole('combobox', { exact: true, name: 'Part' }).click();
    await page.getByRole('option', { name: 'بخش دوم' }).click();
    await expect(rows).toHaveCount(2);

    await page.reload();
    await expect(rows).toHaveCount(2);

    await card.getByRole('button', { name: 'Reset filters' }).click();
    await expect(rows).toHaveCount(10);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
});

test('a column of amounts sorts down, up and back to the order of the book', async ({
    page,
}) => {
    const { rows, table } = await openChapters(page);
    const length = columnHead(table, 'Page count');
    const button = length.getByRole('button');
    await expect(rows).toHaveCount(10);

    await button.click();
    await expect(length).toHaveAttribute('aria-sort', 'descending');
    const descending = await lengthsIn(rows);
    expect(descending).toEqual(descending.toSorted((a, b) => b - a));
    expect(new Set(descending).size).toBeGreaterThan(2);

    await button.click();
    await expect(length).toHaveAttribute('aria-sort', 'ascending');
    expect(await lengthsIn(rows)).toEqual(descending.toReversed());

    await button.click();
    await expect(length).toHaveAttribute('aria-sort', 'none');
    await expect(rows.first()).toHaveAttribute('data-row', 'chapter-0');
});

test('the one stale reference is listed and opens in the editor at its line', async ({
    book,
    page,
}) => {
    const file = required(staleChapter(book).file);
    const { line } = STALE_REFERENCE;
    await page.goto('/en/dashboard');
    const checks = page.locator('#checks');

    await expect(checks.locator('tbody tr[data-severity]')).toHaveCount(1);
    await expect(checks).toContainText(
        `The text mentions “${isolated('فصل سوم')}”, which is now “${isolated('فصل سوم: نور و سایه در حیاط کوچک')}”`,
    );
    const location = checks.getByRole('link', {
        name: `line ${String(line)}`,
    });
    await expect(location).toHaveAttribute('href', editHref(file, line));
    await location.click();
    await expect(page.locator('.cm-activeLine')).toContainText('فصل سوم');
});

test('the documents turn pages, change size and return with Back', async ({
    page,
}) => {
    await page.goto('/en/research');
    const table = page.getByRole('table', { name: 'Research archive' });
    const rows = table.locator('tbody tr[data-row]');
    const pager = page.locator('[data-slot="table-pager"]');

    await expect(rows).toHaveCount(DOCUMENTS_SIZE);
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page).toHaveURL(/documents-page=2/u);
    await expect(rows).toHaveCount(SAMPLE_DOCUMENTS - DOCUMENTS_SIZE);
    await expect(
        page.getByRole('button', { name: 'Next page' }),
    ).toBeDisabled();

    await pager.getByRole('combobox', { name: 'Rows per page' }).click();
    await page.getByRole('option', { exact: true, name: '10' }).click();
    await expect(rows).toHaveCount(10);
    await expect(pager).toContainText(`1 to 10 of ${String(SAMPLE_DOCUMENTS)}`);

    await page.getByLabel('Kind', { exact: true }).click();
    await page.getByRole('option', { name: 'Country studies' }).click();
    await expect(rows).toHaveCount(2);
    const words = columnHead(table, 'Words');
    await words.getByRole('button').click();
    await expect(words).toHaveAttribute('aria-sort', 'descending');
    await page.getByLabel('Search by title or code…').fill('هلند');
    await expect(rows).toHaveCount(1);

    await rows.getByRole('link').click();
    await expect(page).toHaveURL(/doc=countries\/netherlands/u);
    await page.goBack();

    await expect(rows).toHaveCount(1);
    await expect(page.getByLabel('Search by title or code…')).toHaveValue(
        'هلند',
    );
});
