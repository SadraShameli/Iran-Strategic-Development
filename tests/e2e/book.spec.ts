import {
    expect,
    openBook,
    pageInput,
    staleChapter,
    test,
    visiblePage,
} from './support';

test('a page deep link opens that page and only renders what is visible', async ({
    book,
    page,
}) => {
    const target = Math.min(5, book.book.pageCount);

    await openBook(page, `?page=${String(target)}`);

    await expect(pageInput(page)).toHaveValue(String(target));
    await expect(visiblePage(page, target)).toBeVisible();
    await expect(
        page.getByText(`of ${String(book.book.pageCount)}`),
    ).toBeVisible();
    const rendered = await page
        .locator('[data-slot="pdf-stage"][data-state="visible"] .page canvas')
        .count();
    expect(rendered).toBeLessThan(Math.min(book.book.pageCount, 8));
});

test('a chapter deep link opens the chapter and rewrites the URL to its page', async ({
    book,
    page,
}) => {
    const chapter = staleChapter(book);

    await openBook(page, `?chapter=${String(chapter.number)}`);

    await expect(pageInput(page)).toHaveValue(String(chapter.pages.start));
    await expect(page).toHaveURL(
        new RegExp(`page=${String(chapter.pages.start)}`, 'u'),
    );
});

test('the page controls step through the book and keep the URL in sync', async ({
    page,
}) => {
    await openBook(page, '?page=2');

    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(pageInput(page)).toHaveValue('3');
    await expect(page).toHaveURL(/page=3/u);

    await pageInput(page).fill('1');
    await pageInput(page).press('Enter');
    await expect(pageInput(page)).toHaveValue('1');
    await expect(
        page.getByRole('button', { name: 'Previous page' }),
    ).toBeDisabled();
});
