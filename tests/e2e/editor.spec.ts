import type { Page } from '@playwright/test';

import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';

import {
    editHref,
    expect,
    openBook,
    readStored,
    required,
    test,
    typeInEditor,
    writtenChapter,
} from './support';

interface Captured {
    readonly bodies: unknown[];
}

interface Reply {
    readonly json: unknown;
    readonly status?: number;
}

const FAKE_SHA = 'f'.repeat(64);
const NEW_FILE = 'content/book/e2e-new-chapter.md';

async function intercept(
    page: Page,
    method: string,
    path: string,
    reply: (body: unknown, count: number) => Reply,
): Promise<Captured> {
    const captured: Captured = { bodies: [] };
    await page.route(
        (url) => url.pathname === path,
        async (route) => {
            const request = route.request();
            if (request.method() !== method) {
                await route.fallback();
                return;
            }
            const body: unknown = request.postDataJSON();
            captured.bodies.push(body);
            const { json, status = 200 } = reply(body, captured.bodies.length);
            await route.fulfill({ json, status });
        },
    );
    return captured;
}

async function openEntryMenu(page: Page, book: BookSnapshot) {
    const edits = await intercept(page, 'POST', '/api/book/structure', () => ({
        json: { manifestSha: FAKE_SHA },
    }));
    const { file, number } = writtenChapter(book);
    await page.goto('/en/dashboard');
    const item = page.locator(`[data-outline-key="chapter-${String(number)}"]`);
    await item.hover();
    await item.getByRole('button', { name: /^More actions for/u }).click();
    const request = {
        entry: { kind: EntryKind.Chapter, number },
        expect: { file },
        manifestSha: required(book.manifestSha),
    };
    return { edits, file, request };
}

test('the editor opens a chapter right to left with the PDF beside it', async ({
    book,
    page,
}) => {
    const chapter = writtenChapter(book);
    await page.goto(editHref(chapter.file, 3));

    await expect(page.locator('.cm-content')).toBeVisible();
    await expect(page.locator('.cm-line[dir="auto"]').first()).toBeVisible();
    await expect(page.locator('.cm-lineNumbers')).toBeVisible();
    await expect(page.locator('.cm-content')).toHaveAttribute('lang', 'fa');
    await expect(
        page.getByRole('textbox', { name: 'Chapter text' }),
    ).toBeVisible();
    await expect(page.getByTestId('editor-pdf')).toHaveAttribute(
        'data-state',
        'ready',
        { timeout: 45_000 },
    );
    await expect(page.getByText(/^Page \d+ of \d+$/u)).toBeVisible();
    await expect(page.getByText(/\d[\d,]* words?$/u)).toBeVisible();
});

test('⌘F finds words in the file in any spelling', async ({ book, page }) => {
    const chapter = writtenChapter(book);
    await page.goto(editHref(chapter.file));
    await page.locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+f');

    const find = page.getByRole('textbox', { name: 'Find in this file' });
    await expect(find).toBeFocused();
    await find.fill('كوچه');
    await expect(page.locator('.cm-searchMatch').first()).toBeVisible();
    await find.press('Escape');
    await expect(find).toBeHidden();
});

test('editing saves through the content API against the version it read', async ({
    book,
    page,
    request,
}) => {
    const { file } = writtenChapter(book);
    const stored = await readStored(request, file);
    const sha = stored.sha256;
    const saves = await intercept(page, 'PUT', '/api/book/content', () => ({
        json: { file, sha256: FAKE_SHA },
    }));

    await page.goto(editHref(file));
    await typeInEditor(page, '\nآزمون ذخیره');
    await expect(page.getByText(/^Unsaved changes/u)).toBeVisible();
    await page.keyboard.press('ControlOrMeta+s');

    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    expect(saves.bodies).toHaveLength(1);
    expect(saves.bodies[0]).toMatchObject({ file, sha256: sha });
    expect(JSON.stringify(saves.bodies[0])).toContain('آزمون ذخیره');
});

test('a conflict offers to compare and to keep my version', async ({
    book,
    page,
}) => {
    const { file } = writtenChapter(book);
    const theirs = 'e'.repeat(64);
    const saves = await intercept(
        page,
        'PUT',
        '/api/book/content',
        (_body, count) =>
            count === 1
                ? {
                      json: {
                          current: { sha256: theirs, text: '# نسخه دیگر\n' },
                          error: 'changed',
                          file,
                      },
                      status: 409,
                  }
                : { json: { file, sha256: FAKE_SHA } },
    );

    await page.goto(editHref(file));
    await typeInEditor(page, '\nنسخه من');
    await page.keyboard.press('ControlOrMeta+s');

    const dialog = page.getByRole('dialog', {
        name: 'This chapter was changed',
    });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Compare' }).click();
    await expect(
        dialog.getByText('Saved version', { exact: true }),
    ).toBeVisible();
    await expect(dialog.locator('[data-slot="diff-table"]')).toHaveAttribute(
        'dir',
        'rtl',
    );
    await dialog.getByRole('button', { name: 'Keep my version' }).click();

    await expect(dialog).toBeHidden();
    expect(saves.bodies).toHaveLength(2);
    expect(saves.bodies[1]).toMatchObject({ file, sha256: theirs });
});

test('an ended login keeps the text on the page and links to the login', async ({
    book,
    page,
}) => {
    const { file } = writtenChapter(book);
    await intercept(page, 'PUT', '/api/book/content', (_body, count) =>
        count === 1
            ? { json: { error: 'Sign in to read the book.' }, status: 401 }
            : { json: { file, sha256: FAKE_SHA } },
    );
    await page.goto(editHref(file));
    await typeInEditor(page, '\nمتن پیش از ورود');
    await page.keyboard.press('ControlOrMeta+s');

    const notice = page
        .getByRole('alert')
        .filter({ hasText: 'Your login has ended' });
    await expect(notice).toBeVisible();
    await expect(notice.getByRole('link')).toHaveAttribute(
        'href',
        /^\/en\/login/u,
    );
    await expect(page.locator('.cm-content')).toContainText('متن پیش از ورود');
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect(notice).toBeHidden();
});

test('a server fault shows its number and nothing from inside', async ({
    book,
    page,
}) => {
    await intercept(page, 'PUT', '/api/book/content', () => ({
        json: { error: 'secret table name' },
        status: 500,
    }));
    await page.goto(editHref(writtenChapter(book).file));
    await typeInEditor(page, '\nمتن');
    await page.keyboard.press('ControlOrMeta+s');

    await expect(
        page.getByRole('alert').filter({ hasText: 'HTTP 500' }),
    ).toBeVisible();
    await expect(page.getByText('secret table name')).toHaveCount(0);
});

test('on a phone the PDF stays closed until it is asked for', async ({
    book,
    page,
}) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await page.goto(editHref(writtenChapter(book).file));
    await expect(page.locator('.cm-content')).toBeVisible();
    await expect(page.getByTestId('editor-pdf')).toHaveCount(0);

    await page.getByRole('button', { name: 'PDF beside the text' }).click();
    await expect(page.getByTestId('editor-pdf')).toBeVisible();
});

test('live checks find Arabic letters and fix them in place', async ({
    book,
    page,
}) => {
    const chapter = writtenChapter(book);
    await page.goto(editHref(chapter.file));
    await typeInEditor(page, '\nكتاب عربي');

    const findings = page.getByRole('region', { name: 'Check findings' });
    const fix = findings
        .getByRole('button', { name: 'Use Persian ی and ک' })
        .first();
    await expect(fix).toBeVisible({ timeout: 15_000 });
    await fix.click();

    await expect(page.locator('.cm-content')).toContainText('کتاب عربی');
    await expect(page.locator('.cm-content')).not.toContainText('كتاب');
});

test('leaving with unsaved text asks first and keeps a draft', async ({
    book,
    page,
}) => {
    const chapter = writtenChapter(book);
    await page.goto(editHref(chapter.file));
    await typeInEditor(page, '\nپیش‌نویس');
    const overview = page.getByRole('link', { exact: true, name: 'Overview' });
    await overview.click();

    const confirm = page.getByRole('alertdialog', {
        name: 'Leave without saving?',
    });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Keep editing' }).click();
    await expect(page).toHaveURL(/\/edit\?/u);
    await overview.click();
    await confirm.getByRole('button', { name: 'Leave' }).click();
    await expect(page).toHaveURL(/\/en\/dashboard$/u);

    await page.goto(editHref(chapter.file));
    await expect(
        page.getByText('Unsaved changes were kept in this browser'),
    ).toBeVisible();
    await typeInEditor(page, 'قفل');
    await expect(page.locator('.cm-content')).not.toContainText('قفل');
    await page.keyboard.press('ControlOrMeta+s');
    await expect(
        page.getByText(/Choose Restore or Discard for the kept changes/u),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Restore' }).click();
    await expect(page.locator('.cm-content')).toContainText('پیش‌نویس');
    await expect(page.getByText(/^Unsaved changes, kept/u)).toBeVisible();
});

test('the picker lists every chapter and note file in book order', async ({
    book,
    page,
}) => {
    const chapter = writtenChapter(book);
    await page.goto('/en/edit');

    await expect(page.getByText('Choose a file to edit')).toBeVisible();
    const written = [...book.chapters, ...book.notes].filter(
        (entry) => !entry.planned && entry.file,
    );
    for (const entry of written) {
        await expect(
            page.locator('[cmdk-item]', {
                hasText: entry.file?.replace('content/book/', ''),
            }),
        ).toHaveCount(1);
    }
    await page
        .locator('[cmdk-item]', {
            hasText: chapter.file.replace('content/book/', ''),
        })
        .click();
    await expect(page).toHaveURL(editHref(chapter.file));
});

test('start writing a planned chapter opens its new file', async ({
    book,
    page,
}) => {
    const planned = required(book.chapters.find((chapter) => chapter.planned));
    const { manifestSha } = book;
    expect(manifestSha).toBeDefined();
    const starts = await intercept(
        page,
        'POST',
        '/api/book/chapters/start',
        () => ({
            json: { file: NEW_FILE, manifestSha: FAKE_SHA },
        }),
    );
    await page.route(
        (url) =>
            url.pathname === '/api/book/content' &&
            url.searchParams.get('file') === NEW_FILE,
        async (route) => {
            await route.fulfill({
                json: {
                    file: NEW_FILE,
                    sha256: 'd'.repeat(64),
                    text: '# فصل تازه\n',
                },
            });
        },
    );

    await page.goto('/en/dashboard');
    await page
        .locator(`tbody tr[data-row="chapter-${String(planned.number)}"]`)
        .getByRole('button', { name: 'Start writing' })
        .click();

    await expect(page).toHaveURL(editHref(NEW_FILE));
    await expect(page.locator('.cm-content')).toContainText('فصل تازه');
    expect(starts.bodies).toEqual([
        {
            entry: { kind: EntryKind.Chapter, number: planned.number },
            expect: { title: planned.title },
            manifestSha,
        },
    ]);
});

test.describe('the menu of an entry in the outline', () => {
    test('renames the entry it shows', async ({ book, page }) => {
        const { edits, request } = await openEntryMenu(page, book);
        await page.getByRole('menuitem', { name: 'Rename…' }).click();
        const dialog = page.getByRole('dialog', { name: 'Rename' });
        await dialog.getByLabel('Title').fill('عنوان آزمایشی');
        await dialog.getByRole('button', { name: 'Rename' }).click();
        await expect(dialog).toBeHidden();

        expect(edits.bodies).toEqual([
            { ...request, op: 'rename', title: 'عنوان آزمایشی' },
        ]);
    });

    test('removes the entry it shows and says where the text stays', async ({
        book,
        page,
    }) => {
        const { edits, file, request } = await openEntryMenu(page, book);
        await page
            .getByRole('menuitem', { name: 'Remove from the book…' })
            .click();
        const dialog = page.getByRole('alertdialog');
        await expect(dialog).toContainText(`Its text stays saved as ${file}.`);
        await dialog.getByRole('button', { name: 'Remove' }).click();
        await expect(dialog).toBeHidden();

        expect(edits.bodies).toEqual([{ ...request, op: 'remove' }]);
    });
});

test('the viewer opens the page it shows in the editor', async ({
    book,
    page,
}) => {
    const chapter = writtenChapter(book);
    await openBook(page, `?page=${String(chapter.pages.start)}`);

    const edit = page.getByRole('link', { name: 'Edit this page' });
    await expect(edit).toHaveAttribute(
        'href',
        new RegExp(
            String.raw`^/en/edit\?file=${encodeURIComponent(chapter.file)}&line=\d+$`,
            'u',
        ),
    );
});

test('the viewer offers the chapter and a page range as exports', async ({
    book,
    page,
}) => {
    const chapter = writtenChapter(book);
    await openBook(page, `?page=${String(chapter.pages.start)}`);
    await page.getByRole('button', { name: 'Download or print' }).click();

    await expect(
        page.getByRole('menuitem', { name: /^This chapter/u }),
    ).toHaveAttribute(
        'href',
        `/api/book/export?chapter=${String(chapter.number)}`,
    );
    await page.getByRole('menuitem', { name: 'Page range…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Download pages' });
    await dialog.getByLabel('From page').fill('3');
    await dialog.getByLabel('To page').fill('5');
    await expect(
        dialog.getByRole('link', { name: 'Download' }),
    ).toHaveAttribute('href', '/api/book/export?pages=3-5');
});
