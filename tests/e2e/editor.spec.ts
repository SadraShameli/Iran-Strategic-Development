import type { Page } from '@playwright/test';

import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';
import { isolated } from '~/lib/i18n/bidi';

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
    await expect(page.locator('.cm-line[dir="rtl"]').first()).toBeVisible();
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

    const find = page.getByRole('textbox', { name: 'Find in this text' });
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
    await expect(page.getByText('Not saved yet')).toBeVisible();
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
        name: 'This text was changed',
    });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Compare' }).click();
    await expect(dialog.locator('[data-slot="diff-name"]')).toHaveText([
        '−Saved version',
        '+Your version',
    ]);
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
    await intercept(page, 'PUT', '/api/book/content', () => ({
        json: { file, sha256: FAKE_SHA },
    }));
    let hasLoginEnded = false;
    await page.route('**/api/book/**', (route) =>
        hasLoginEnded
            ? route.fulfill({
                  json: { error: 'Sign in to read the book.' },
                  status: 401,
              })
            : route.fallback(),
    );
    await page.goto(editHref(file));
    await typeInEditor(page, '\nمتن پیش از ورود');
    hasLoginEnded = true;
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
    hasLoginEnded = false;
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect(notice).toBeHidden();
});

test('a server fault keeps the text and shows its number under the details', async ({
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

    const notice = page
        .getByRole('alert')
        .filter({ hasText: 'Something went wrong' });
    await expect(notice).toBeVisible();
    await expect(notice).not.toContainText('HTTP 500');
    await notice.getByRole('button', { name: 'Details' }).click();
    await expect(notice).toContainText('HTTP 500');
});

test('on a phone the text and the book page take turns', async ({
    book,
    page,
}) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await page.goto(editHref(writtenChapter(book).file));
    await expect(page.locator('.cm-content')).toBeVisible();
    await expect(page.getByTestId('editor-pdf')).toHaveCount(0);

    await page.getByRole('radio', { name: 'Book page' }).click();
    await expect(page.getByTestId('editor-pdf')).toBeVisible();
    await expect(page.locator('.cm-content')).toBeHidden();
    await page.getByRole('radio', { name: 'Text' }).click();
    await expect(page.locator('.cm-content')).toBeVisible();
});

test('live checks find Arabic letters and fix them in place', async ({
    book,
    page,
}) => {
    const chapter = writtenChapter(book);
    await page.goto(editHref(chapter.file));
    await typeInEditor(page, '\nكتاب عربي');

    await page
        .getByRole('button', { name: /warnings?$/u })
        .click({ timeout: 15_000 });
    const findings = page.getByRole('region', { name: 'Check findings' });
    const fix = findings
        .getByRole('button', {
            name: `Use Persian ${isolated('ی')} and ${isolated('ک')}`,
        })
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
    await expect(page.getByText('Not saved yet')).toBeVisible();
});

test('another language waits for the browser to ask, and the page goes on after a no', async ({
    book,
    page,
}) => {
    await page.goto(editHref(writtenChapter(book).file));
    await typeInEditor(page, '\nپیش‌نویس');
    const asked: string[] = [];
    page.on('dialog', (dialog) => {
        asked.push(dialog.type());
        void dialog.dismiss();
    });

    await page.getByRole('button', { name: 'Account and settings' }).click();
    await page.getByRole('menuitem', { name: 'Language' }).click();
    await page.getByRole('menuitemradio', { name: 'Nederlands' }).click();

    await expect.poll(() => asked).toEqual(['beforeunload']);
    await expect(page.locator('html')).not.toHaveAttribute('data-leaving');
    await page.getByRole('link', { exact: true, name: 'Overview' }).click();
    await page
        .getByRole('alertdialog', { name: 'Leave without saving?' })
        .getByRole('button', { name: 'Leave' })
        .click();
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
});

test('coming back to a text starts it again and keeps what is typed then', async ({
    book,
    page,
}) => {
    const confirm = page.getByRole('alertdialog', {
        name: 'Leave without saving?',
    });
    const kept = page.getByText('Unsaved changes were kept in this browser');
    const leaveAndReturn = async () => {
        await page.getByRole('link', { exact: true, name: 'Overview' }).click();
        await confirm.getByRole('button', { name: 'Leave' }).click();
        await expect(page).toHaveURL(/\/en\/dashboard$/u);
        await page.goBack();
        await expect(kept).toBeVisible();
    };
    await page.goto(editHref(writtenChapter(book).file));
    await typeInEditor(page, '\nنوشته یکم');
    await leaveAndReturn();
    await page.getByRole('button', { name: 'Discard' }).click();
    await page
        .getByRole('alertdialog', { name: 'Discard the kept changes?' })
        .getByRole('button', { name: 'Discard' })
        .click();
    await page.locator('.cm-content').press('ControlOrMeta+End');
    await expect(page.locator('.cm-content')).not.toContainText('نوشته یکم');
    await typeInEditor(page, '\nنوشته دوم');

    await leaveAndReturn();

    await page.getByRole('button', { name: 'Restore' }).click();
    await page.locator('.cm-content').press('ControlOrMeta+End');
    await expect(page.locator('.cm-content')).toContainText('نوشته دوم');
});

test('the picker lists every chapter and note file in book order', async ({
    book,
    page,
}) => {
    const chapter = writtenChapter(book);
    await page.goto('/en/edit');

    await expect(
        page.getByRole('main').getByText('What do you want to work on?'),
    ).toBeVisible();
    const nameOf = ({ number, title }: { number: number; title: string }) =>
        `Chapter ${String(number)}: ${title}`;
    const written = [
        ...book.chapters.map((entry) => ({ ...entry, name: nameOf(entry) })),
        ...book.notes.map((entry) => ({
            ...entry,
            name: `${entry.label}: ${entry.title}`,
        })),
    ].filter((entry) => !entry.planned && entry.file);
    const outside = page.locator('[cmdk-group]', {
        hasText: 'Not in the book',
    });
    for (const { name, title } of written) {
        await expect(
            page.getByRole('option', { exact: true, name }),
        ).toHaveCount(1);
        await expect(
            outside.getByRole('option', { exact: true, name: title }),
        ).toHaveCount(0);
    }
    await page
        .locator('[cmdk-item]', {
            hasText: nameOf(chapter),
        })
        .click();
    await expect(page).toHaveURL(editHref(chapter.file));
});

test('the picker asks for a text when the arrow keys reach it, and only then', async ({
    page,
}) => {
    const asked: string[] = [];
    page.on('request', (request) => {
        if (request.url().includes('/api/book/content?file=')) {
            asked.push(request.url());
        }
    });
    await page.goto('/en/edit');
    await page.locator('[data-file]').first().waitFor();
    await page.getByRole('combobox').focus();
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => asked.length).toBe(1);

    await page.keyboard.press('Enter');

    await expect(page.locator('.cm-content .cm-line').first()).toBeVisible();
    expect(asked).toHaveLength(1);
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
    await page
        .getByRole('alertdialog')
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
        await dialog.getByLabel('Title', { exact: true }).fill('عنوان آزمایشی');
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
            .getByRole('menuitem', { name: 'Take out of the book…' })
            .click();
        const dialog = page.getByRole('alertdialog');
        await expect(dialog).toContainText(
            'Its text is kept: you find it in the editor under “Not in the book”, where you can put it back.',
        );
        await expect(dialog).not.toContainText(file);
        await dialog
            .getByRole('button', { name: 'Take out of the book' })
            .click();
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
    await page.getByRole('menuitem', { name: 'Choose pages…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Download pages' });
    await dialog.getByLabel('From page').fill('3');
    await dialog.getByLabel('To page').fill('5');
    await expect(
        dialog.getByRole('link', { name: 'Download' }),
    ).toHaveAttribute('href', '/api/book/export?pages=3-5');
});
