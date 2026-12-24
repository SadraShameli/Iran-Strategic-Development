import {
    expect,
    openBook,
    pageInput,
    readSnapshot,
    required,
    saveText,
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

test.describe('while someone writes', () => {
    test.use({ allowBookWrites: true });

    test('a new build swaps in without moving the reader', async ({
        book,
        page,
        request,
    }) => {
        await openBook(page, '?page=7');
        const before = await page
            .getByTestId('book-viewer')
            .getAttribute('data-source');
        await page.evaluate(() => {
            Reflect.set(globalThis, '__sameDocument', true);
        });

        await saveText(
            request,
            required(staleChapter(book).file),
            (text) => `${text}\nیک جمله تازه درباره باغ.\n`,
        );

        await expect
            .poll(
                async () => {
                    const { version } = await readSnapshot(request);
                    return version;
                },
                { timeout: 45_000 },
            )
            .not.toBe(book.version);
        const { version } = await readSnapshot(request);
        await expect(page.getByTestId('book-viewer')).toHaveAttribute(
            'data-source',
            new RegExp(required(version), 'u'),
            { timeout: 20_000 },
        );
        expect(before).not.toContain(required(version));
        await expect(pageInput(page)).toHaveValue('7');
        await expect(visiblePage(page, 7)).toBeVisible();
        await expect(page.locator('[data-slot="pdf-stage"]')).toHaveCount(1);
        const isSameDocument = await page.evaluate(
            () => Reflect.get(globalThis, '__sameDocument') === true,
        );
        expect(isSameDocument).toBe(true);
    });
});
