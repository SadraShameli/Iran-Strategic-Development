import type { Locator, Page } from '@playwright/test';

import { STALE_REFERENCE } from '../stubs/sampleBook';
import { SAMPLE_DOCUMENTS } from './sampleArchive';
import { editHref, expect, required, staleChapter, test } from './support';

const DOCUMENTS_SIZE = 25;

test.use({ viewport: { height: 1000, width: 1440 } });

function columnHead(table: Locator, name: string): Locator {
    return table.getByRole('columnheader', { name });
}

async function lengthsIn(rows: Locator): Promise<number[]> {
    const cells = await rows.locator('td:nth-child(5)').allInnerTexts();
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
        '1–10 of 10',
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
    await expect(card.getByText('Nothing matches')).toBeVisible();
    await card.getByRole('button', { name: 'Clear the search' }).click();
    await expect(rows).toHaveCount(10);
});

test('the chapters filter by part and state, and Reset shows them all again', async ({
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

    await card.getByRole('button', { name: 'Reset' }).click();
    await expect(rows).toHaveCount(10);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
});

test('a column sorts up, down and back to the order of the book', async ({
    page,
}) => {
    const { rows, table } = await openChapters(page);
    const length = columnHead(table, 'Page count');
    const button = length.getByRole('button');
    await expect(rows).toHaveCount(10);

    await button.click();
    await expect(length).toHaveAttribute('aria-sort', 'ascending');
    const ascending = await lengthsIn(rows);
    expect(ascending).toEqual(ascending.toSorted((a, b) => a - b));
    expect(new Set(ascending).size).toBeGreaterThan(2);

    await button.click();
    await expect(length).toHaveAttribute('aria-sort', 'descending');
    expect(await lengthsIn(rows)).toEqual(ascending.toReversed());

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
        'mentions «فصل سوم», which is now «فصل سوم: نور و سایه در حیاط کوچک»',
    );
    const location = checks.getByRole('link', {
        name: `${file}:${String(line)}`,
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
    await expect(pager).toContainText(`1–10 of ${String(SAMPLE_DOCUMENTS)}`);

    await page.getByLabel('Kind', { exact: true }).click();
    await page.getByRole('option', { name: 'Country studies' }).click();
    await expect(rows).toHaveCount(2);
    const words = columnHead(table, 'Words');
    await words.getByRole('button').click();
    await expect(words).toHaveAttribute('aria-sort', 'ascending');
    await page.getByLabel('Search titles and ids…').fill('هلند');
    await expect(rows).toHaveCount(1);

    await rows.getByRole('link').click();
    await expect(page).toHaveURL(/doc=countries\/netherlands/u);
    await page.goBack();

    await expect(rows).toHaveCount(1);
    await expect(page.getByLabel('Search titles and ids…')).toHaveValue('هلند');
});
