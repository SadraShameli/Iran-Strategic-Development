import type { Page } from '@playwright/test';

import {
    expect,
    openBook,
    pageInput,
    required,
    test,
    VISIBLE_STAGE,
    visiblePage,
} from './support';

const EDIT_ADDRESS = /\/en\/edit\?file=/u;

async function pageWidth(page: Page): Promise<number> {
    const box = await page
        .locator(`${VISIBLE_STAGE} .page`)
        .first()
        .boundingBox();
    return box?.width ?? 0;
}

function withoutSpaces(text: string): string {
    return text.replaceAll(/\s/gu, '');
}

test('the zoom menu applies a preset and the browser remembers it', async ({
    page,
}) => {
    await openBook(page, '?page=2');
    const level = page.getByRole('button', { name: 'Zoom level' });
    const before = await pageWidth(page);

    await level.click();
    await page.getByRole('menuitemradio', { name: '200%' }).click();

    await expect(level).toHaveText('200%');
    await expect.poll(() => pageWidth(page)).toBeGreaterThan(before);

    await openBook(page, '?page=2');
    await expect(page.getByRole('button', { name: 'Zoom level' })).toHaveText(
        '200%',
    );
});

test('the keyboard turns pages right to left, jumps to the ends and zooms', async ({
    book,
    page,
}) => {
    await openBook(page, '?page=2');

    await page.keyboard.press('ArrowLeft');
    await expect(pageInput(page)).toHaveValue('3');
    await page.keyboard.press('ArrowRight');
    await expect(pageInput(page)).toHaveValue('2');
    await page.keyboard.press('End');
    await expect(pageInput(page)).toHaveValue(String(book.book.pageCount));
    await page.keyboard.press('Home');
    await expect(pageInput(page)).toHaveValue('1');

    const before = await pageWidth(page);
    await page.keyboard.press('ControlOrMeta+=');
    await expect.poll(() => pageWidth(page)).toBeGreaterThan(before);
});

test('the two-page spread lays pages out right to left', async ({ page }) => {
    await openBook(page, '?page=1');

    await page.getByRole('radio', { name: 'Two-page spread' }).click();

    await expect(page.locator(`${VISIBLE_STAGE} .pdfViewer`)).toHaveAttribute(
        'dir',
        'rtl',
    );
    await expect(
        page.locator(`${VISIBLE_STAGE} .spread`).first(),
    ).toBeVisible();
    await page.getByRole('radio', { name: 'Continuous scroll' }).click();
    await expect(page.locator(`${VISIBLE_STAGE} .spread`)).toHaveCount(0);
});

test('the thumbnail rail draws pages lazily and jumps to the one clicked', async ({
    book,
    page,
}) => {
    await openBook(page, '?page=1');

    await page.keyboard.press('t');
    const rail = page.getByRole('navigation', { name: 'Page thumbnails' });
    await expect(rail).toBeVisible();
    await expect(rail.getByRole('button')).toHaveCount(book.book.pageCount);
    await expect(
        rail.getByRole('button', { exact: true, name: 'Page 1' }),
    ).toHaveAttribute('aria-current', 'page');
    await expect
        .poll(() =>
            rail
                .locator('li[data-page="1"] img')
                .evaluate((image: HTMLImageElement) => image.naturalWidth),
        )
        .toBeGreaterThan(0);

    await rail.getByRole('button', { exact: true, name: 'Page 3' }).click();

    await expect(pageInput(page)).toHaveValue('3');
    await expect(visiblePage(page, 3)).toBeVisible();
    await expect(
        rail.getByRole('button', { exact: true, name: 'Page 3' }),
    ).toHaveAttribute('aria-current', 'page');
});

test('? lists the keyboard shortcuts', async ({ page }) => {
    await openBook(page, '?page=1');

    await page.keyboard.press('Shift+?');

    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Next page');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
});

test('F reads fullscreen and Esc comes back', async ({ page }) => {
    await openBook(page, '?page=1');

    await page.keyboard.press('f');
    await expect(page.locator('[data-fullscreen="true"]')).toBeVisible();
    await expect(
        page.getByRole('button', { name: 'Leave fullscreen' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Leave fullscreen' }).click();
    await expect(page.locator('[data-fullscreen="false"]')).toBeVisible();
});

test('the download menu saves the whole book as a PDF', async ({ page }) => {
    await openBook(page, '?page=1');

    await page.getByRole('button', { name: 'Download or print' }).click();
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('menuitem', { name: 'Download PDF' }).click(),
    ]);

    expect(download.suggestedFilename()).toMatch(/\.pdf$/u);
});

test('/book on its own returns to the last page this browser read', async ({
    book,
    page,
}) => {
    const target = Math.min(6, book.book.pageCount);
    await openBook(page, `?page=${String(target)}`);
    await expect(pageInput(page)).toHaveValue(String(target));
    await expect
        .poll(() =>
            page.evaluate(() =>
                globalThis.localStorage.getItem('book-viewer:last-page'),
            ),
        )
        .toBe(String(target));

    await openBook(page, '');

    await expect(pageInput(page)).toHaveValue(String(target));
    await expect(page).toHaveURL(new RegExp(`page=${String(target)}$`, 'u'));
});

test('a narrow toolbar moves its tools into one menu', async ({
    book,
    page,
}) => {
    await page.setViewportSize({ height: 900, width: 760 });
    const chapter = required(book.chapters[1]);
    await openBook(page, `?page=${String(chapter.pages.start)}`);
    const toolbar = page.getByRole('toolbar', { name: 'Book tools' });
    const more = toolbar.getByRole('button', { name: 'More tools' });

    await expect(
        toolbar.getByRole('radio', { name: 'Two-page spread' }),
    ).toBeHidden();
    await more.click();
    const menu = page.getByRole('menu', { name: 'More tools' });
    await menu.getByRole('menuitemradio', { name: 'Two-page spread' }).click();
    await expect(
        page.locator(`${VISIBLE_STAGE} .spread`).first(),
    ).toBeVisible();

    await more.click();
    await expect(
        menu.getByRole('menuitemradio', { name: 'Two-page spread' }),
    ).toHaveAttribute('aria-checked', 'true');
    await expect(
        menu.getByRole('menuitem', { name: 'Edit this page' }),
    ).toHaveCount(0);
    await menu.getByRole('menuitem', { name: 'Next section' }).click();
    await expect(menu).toBeHidden();
    const edit = toolbar.getByRole('link', { name: 'Edit this page' });
    await expect(edit).toHaveAttribute('href', EDIT_ADDRESS);

    await page.setViewportSize({ height: 844, width: 390 });
    await expect(edit).toBeHidden();
    await more.click();
    await expect(
        menu.getByRole('menuitem', { name: 'Edit this page' }),
    ).toHaveAttribute('href', EDIT_ADDRESS);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await more.click();
    await menu.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click();
    await expect(
        page.getByRole('dialog', { name: 'Keyboard shortcuts' }),
    ).toBeVisible();
});

test('on a phone the previews open at the page and close after a choice', async ({
    page,
}) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await openBook(page, '?page=7');
    const opener = page
        .getByRole('toolbar', { name: 'Book tools' })
        .getByRole('button', { name: 'Page thumbnails' });
    const previews = page.getByRole('dialog', { name: 'Page thumbnails' });

    await opener.click();
    const current = previews.getByRole('button', {
        exact: true,
        name: 'Page 7',
    });
    await expect(current).toBeFocused();
    await expect(current).toBeInViewport();

    await previews.getByRole('button', { exact: true, name: 'Page 6' }).click();
    await expect(previews).toBeHidden();
    await expect(pageInput(page)).toHaveValue('6');
    await expect(opener).toBeFocused();
});

test('a wide toolbar leaves only the shortcuts to the menu', async ({
    page,
}) => {
    await page.setViewportSize({ height: 900, width: 1600 });
    await openBook(page, '?page=7');
    const toolbar = page.getByRole('toolbar', { name: 'Book tools' });

    for (const name of ['Next section', 'Next chapter', 'Fullscreen']) {
        await expect(
            toolbar.getByRole('button', { exact: true, name }),
        ).toBeVisible();
    }
    await toolbar.getByRole('button', { name: 'More tools' }).click();
    await expect(
        page.getByRole('menu', { name: 'More tools' }).getByRole('menuitem'),
    ).toHaveCount(1);
});

test('the contents of the book name the chapter each link leads to', async ({
    book,
    page,
}) => {
    const chapter = required(book.chapters[0]);
    await openBook(page, '?page=2');

    await page
        .getByRole('link', { exact: true, name: `فصل صفر: ${chapter.title} ۳` })
        .click();

    await expect(pageInput(page)).toHaveValue(String(chapter.pages.start));
});

test('a screen reader meets the headings of the page with their text', async ({
    book,
    page,
}) => {
    const chapter = required(book.chapters[0]);
    const { page: shown, title } = required(chapter.sections[0]);
    await openBook(page, `?page=${String(shown)}`);
    const browser = await page.context().newCDPSession(page);

    await expect
        .poll(async () => {
            const { nodes } = await browser.send('Accessibility.getFullAXTree');
            return nodes
                .filter(({ role }) => role?.value === 'heading')
                .map(({ name }) => withoutSpaces(String(name?.value)));
        })
        .toEqual(
            expect.arrayContaining(
                [`فصل صفر: ${chapter.title}`, title].map(withoutSpaces),
            ),
        );
});

test('the book opens at the asked page for a reader who wants less motion', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openBook(page, '?page=3');

    await expect(visiblePage(page, 3)).toBeInViewport();
    await expect(visiblePage(page, 2)).not.toBeInViewport();
    await expect(pageInput(page)).toHaveValue('3');
});
