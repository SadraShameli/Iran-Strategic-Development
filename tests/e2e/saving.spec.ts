import type { Page } from '@playwright/test';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { type BookSnapshot, BuildState } from '~/lib/book/snapshot';

import { MEMBER } from './sampleSite';
import {
    editHref,
    expect,
    readSnapshot,
    readStored,
    required,
    saveText,
    staleChapter,
    test,
    typeInEditor,
    writtenChapter,
} from './support';

const REBUILD_TIMEOUT_MS = 45_000;
const LINES_TO_WALK = 30;
const SENTENCE = 'جمله‌ای برای آزمون ذخیره';
const NEW_TITLE = 'باغ روی پله‌ها';
const UPDATING = 'The book is being updated. This works again in a moment.';

test.use({ allowBookWrites: true, viewport: { height: 1000, width: 1440 } });

function entryRow(page: Page, title: string) {
    return page
        .locator('#chapters tbody tr[data-planned]')
        .filter({ hasText: title });
}

async function openEntryMenu(page: Page, title: string): Promise<void> {
    await entryRow(page, title)
        .getByRole('button', { name: /^More actions for/u })
        .click();
}

function saveState(page: Page) {
    return page.locator('[data-slot="save-state"]');
}

async function showEndOfText(page: Page): Promise<void> {
    await page.locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+End');
}

function titlesOf({ chapters }: BookSnapshot): string[] {
    return chapters.map(({ title }) => title);
}

test('a save is stored at once, and the PDF beside the text follows by itself', async ({
    book,
    page,
    request,
}) => {
    const { file } = writtenChapter(book);
    await page.goto(editHref(file));
    const viewer = page.getByTestId('editor-pdf');
    await expect(viewer).toHaveAttribute('data-state', 'ready', {
        timeout: 45_000,
    });
    const requested: string[] = [];
    page.on('request', (sent) => {
        requested.push(new URL(sent.url()).pathname);
    });

    await typeInEditor(page, `\n${SENTENCE}`);
    await page.getByRole('button', { name: /^Save/u }).click();

    await expect(saveState(page)).toHaveText('Saved');
    const stored = await readStored(request, file);
    expect(stored.text).toContain(SENTENCE);
    await expect
        .poll(
            async () => {
                const { blocks } = await readSnapshot(request);
                return blocks.some(({ text }) => text.includes(SENTENCE));
            },
            { timeout: REBUILD_TIMEOUT_MS },
        )
        .toBe(true);
    const { version } = await readSnapshot(request);
    expect(version).not.toBe(book.version);
    await expect
        .poll(() => requested, { timeout: 20_000 })
        .toContain(`/api/book/pdf/${version ?? ''}`);
    expect(requested).not.toContain('/api/book/build');
    await expect(viewer).toHaveAttribute('data-state', 'ready');
});

test('two writers never overwrite each other', async ({
    book,
    page,
    request,
}) => {
    const { file } = writtenChapter(book);
    await page.goto(editHref(file));
    await typeInEditor(page, '\nمتن من');
    await saveText(request, file, (text) => `${text}\nمتن دیگری\n`);

    await page.keyboard.press('ControlOrMeta+s');

    const dialog = page.getByRole('dialog', {
        name: 'This text was changed',
    });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Use the saved version' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.cm-content')).toContainText('متن دیگری');
    await expect(page.locator('.cm-content')).not.toContainText('متن من');
    const stored = await readStored(request, file);
    expect(stored.text).not.toContain('متن من');
});

test('the conflict window keeps its words while it closes', async ({
    book,
    page,
    request,
}) => {
    const { file } = writtenChapter(book);
    await page.goto(editHref(file));
    await typeInEditor(page, '\nمتن من');
    await saveText(request, file, (text) => `${text}\nمتن دیگری\n`);
    await page.addStyleTag({
        content:
            '[data-slot="dialog-content"][data-state="closed"] { animation-duration: 3s !important; }',
    });
    await page.keyboard.press('ControlOrMeta+s');
    const dialog = page.getByRole('dialog', { name: 'This text was changed' });
    await dialog.getByRole('button', { name: 'Use the saved version' }).click();

    const closing = page.locator(
        '[data-slot="dialog-content"][data-state="closed"]',
    );
    await expect(closing).toContainText('This text was changed');
    await expect(closing).not.toContainText('deleted');
    await expect(closing).toHaveCount(0);
});

test('the history of the order of the book reads from left to right', async ({
    page,
    request,
}) => {
    await saveText(request, MANIFEST_FILE, (text) => `${text}# نظم\n`);
    await page.goto(editHref(MANIFEST_FILE));
    const opener = page.getByRole('button', { name: 'History' });
    await opener.focus();
    await page.keyboard.press('Enter');
    await page
        .getByRole('list', { name: 'Versions' })
        .getByRole('listitem')
        .last()
        .getByRole('button')
        .click();
    await expect(page.locator('[data-slot="diff-table"]')).toHaveAttribute(
        'dir',
        'ltr',
    );

    await page.keyboard.press('Escape');

    await expect(opener).toBeFocused();
});

test('a new title of a written chapter is undone from its message', async ({
    book,
    page,
    request,
}) => {
    const { file, number, title } = writtenChapter(book);
    const before = await readStored(request, file);
    await page.goto('/en/dashboard');
    await openEntryMenu(page, title);
    await page.getByRole('menuitem', { name: 'Rename…' }).click();
    const rename = page.getByRole('dialog', { name: 'Rename' });
    await rename.getByLabel('Title', { exact: true }).fill(NEW_TITLE);
    await rename.getByRole('button', { name: 'Rename' }).click();
    const message = page
        .locator('[data-sonner-toast]')
        .filter({ hasText: 'Renamed.' });
    await expect(message).toContainText('shows the new title in a moment');
    const renamed = await readStored(request, file);
    expect(renamed.text).toContain(`# ${NEW_TITLE}\n`);

    await message.getByRole('button', { name: 'Undo' }).click();

    await expect(
        page.getByText('Undone. The book is as it was before.'),
    ).toBeVisible();
    await expect(readStored(request, file)).resolves.toEqual(before);
    await expect(entryRow(page, title)).toHaveAttribute(
        'data-row',
        `chapter-${String(number)}`,
        { timeout: REBUILD_TIMEOUT_MS },
    );
});

test('the history compares an earlier version and brings it back', async ({
    book,
    page,
    request,
}) => {
    const { file } = writtenChapter(book);
    const original = await readStored(request, file);
    await saveText(request, file, (text) => `${text}\n${SENTENCE}\n`);

    await page.goto(editHref(file));
    await showEndOfText(page);
    await expect(page.locator('.cm-content')).toContainText(SENTENCE);
    await page.getByRole('button', { name: 'History' }).click();
    const versions = page
        .getByRole('list', { name: 'Versions' })
        .getByRole('listitem');
    await expect(versions.first()).toContainText('Saved');
    await expect(versions.first()).toContainText(MEMBER.name);
    await expect(versions.last()).toContainText('Original text');
    await versions.last().getByRole('button').click();

    const diff = page.locator('[data-slot="diff-table"]');
    await expect(diff).toHaveAttribute('dir', 'rtl');
    await expect(diff).toContainText(SENTENCE);
    await page.getByRole('button', { name: 'Restore this version' }).click();
    const confirm = page.getByRole('alertdialog', {
        name: 'Restore this version?',
    });
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    const unchanged = await readStored(request, file);
    expect(unchanged.text).toContain(SENTENCE);

    await page.getByRole('button', { name: 'Restore this version' }).click();
    await confirm.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText(/^Restored the version of/u)).toBeVisible();
    await showEndOfText(page);
    await expect(page.locator('.cm-content')).toContainText(
        required(original.text.trimEnd().split('\n').at(-1)),
    );
    await expect(page.locator('.cm-content')).not.toContainText(SENTENCE);
    await expect(readStored(request, file)).resolves.toEqual(original);

    await page.getByRole('button', { name: 'History' }).click();
    await expect(versions.first()).toContainText('Earlier version restored');
});

test('a new chapter is added, moved, renamed and removed', async ({
    book,
    page,
    request,
}) => {
    await page.goto('/en/dashboard');
    await page
        .locator('#chapters')
        .getByRole('button', { name: 'Add' })
        .click();
    const dialog = page.getByRole('dialog', { name: 'Add to the book' });
    await dialog.getByLabel('Title', { exact: true }).fill(NEW_TITLE);
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog).toBeHidden();
    await expect(
        page.getByText(`Added “${NEW_TITLE}” to the book.`),
    ).toBeVisible();
    await expect(entryRow(page, NEW_TITLE)).toHaveAttribute(
        'data-row',
        `chapter-${String(book.chapters.length)}`,
        { timeout: REBUILD_TIMEOUT_MS },
    );

    await openEntryMenu(page, NEW_TITLE);
    await page.getByRole('menuitem', { name: 'Move up' }).click();
    await expect(entryRow(page, NEW_TITLE)).toHaveAttribute(
        'data-row',
        `chapter-${String(book.chapters.length - 1)}`,
        { timeout: REBUILD_TIMEOUT_MS },
    );

    await openEntryMenu(page, NEW_TITLE);
    await page.getByRole('menuitem', { name: 'Rename…' }).click();
    const rename = page.getByRole('dialog', { name: 'Rename' });
    await rename.getByLabel('Title', { exact: true }).fill('باغ کنار پنجره');
    await rename.getByRole('button', { name: 'Rename' }).click();
    await expect(entryRow(page, 'باغ کنار پنجره')).toBeVisible({
        timeout: REBUILD_TIMEOUT_MS,
    });

    await openEntryMenu(page, 'باغ کنار پنجره');
    await page.getByRole('menuitem', { name: 'Take out of the book…' }).click();
    const remove = page.getByRole('alertdialog');
    await expect(remove).toContainText('no text is lost');
    await expect(remove).toContainText('its title is not kept');
    await remove.getByRole('button', { name: 'Take out of the book' }).click();
    await expect(entryRow(page, 'باغ کنار پنجره')).toHaveCount(0, {
        timeout: REBUILD_TIMEOUT_MS,
    });
    expect(titlesOf(await readSnapshot(request))).toEqual(titlesOf(book));
});

test('a translated title is shown on the pages in that language, and the PDF stays the same', async ({
    book,
    page,
    request,
}) => {
    const { number, title } = writtenChapter(book);
    const row = page.locator(`tbody tr[data-row="chapter-${String(number)}"]`);
    await page.goto('/en/dashboard');
    await openEntryMenu(page, title);
    await page.getByRole('menuitem', { name: 'Rename…' }).click();
    const rename = page.getByRole('dialog', { name: 'Rename' });
    await rename.getByLabel('English').fill('Why a garden?');
    await rename.getByRole('button', { name: 'Rename' }).click();

    await expect(row).toContainText('Why a garden?', {
        timeout: REBUILD_TIMEOUT_MS,
    });
    await expect(row).not.toContainText(title);
    const translated = await readSnapshot(request);
    expect(translated.version).toBe(book.version);
    expect(titlesOf(translated)).toEqual(titlesOf(book));

    await page.goto('/nl/overzicht');
    await expect(row.locator('[lang="fa"]')).toHaveText(title);
    await page.goto('/dashboard');
    await expect(row).toContainText(title);
});

test('a move is undone from its message, which brings back the order of before', async ({
    book,
    page,
    request,
}) => {
    const { number, title } = staleChapter(book);
    const before = await readStored(request, MANIFEST_FILE);
    await page.goto('/en/dashboard');
    await openEntryMenu(page, title);
    await page.getByRole('menuitem', { name: 'Move up' }).click();
    const message = page
        .locator('[data-sonner-toast]')
        .filter({ hasText: `Moved “${title}”.` });
    await expect(message).toBeVisible();
    const moved = await readStored(request, MANIFEST_FILE);
    expect(moved.text).not.toBe(before.text);

    await message.getByRole('button', { name: 'Undo' }).click();

    await expect(
        page.getByText('Undone. The book is as it was before.'),
    ).toBeVisible();
    await expect(readStored(request, MANIFEST_FILE)).resolves.toEqual(before);
    await expect
        .poll(
            async () => {
                const { build, manifestSha } = await readSnapshot(request);
                return { manifestSha, state: build.state };
            },
            { timeout: REBUILD_TIMEOUT_MS },
        )
        .toEqual({
            manifestSha: book.manifestSha,
            state: BuildState.Succeeded,
        });
    await expect(entryRow(page, title)).toHaveAttribute(
        'data-row',
        `chapter-${String(number)}`,
    );
});

test('a chapter taken out of the book is put back with its text at the chosen place', async ({
    book,
    page,
    request,
}) => {
    const chapter = required(book.chapters[2]);
    const file = required(chapter.file);
    const { title } = chapter;
    const text = await readStored(request, file);
    await page.goto('/en/dashboard');
    await openEntryMenu(page, title);
    await page.getByRole('menuitem', { name: 'Take out of the book…' }).click();
    await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Take out of the book' })
        .click();
    await expect(entryRow(page, title)).toHaveCount(0, {
        timeout: REBUILD_TIMEOUT_MS,
    });
    expect(titlesOf(await readSnapshot(request))).not.toContain(title);

    await page.goto('/en/edit');
    await page
        .getByRole('option', {
            name: `Put “${title}” back in the book…`,
        })
        .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('back in the book');
    await dialog.getByRole('combobox', { name: 'Part' }).click();
    await page
        .getByRole('option', { name: required(book.parts[0]).title })
        .click();
    await dialog.getByRole('combobox', { name: 'Place' }).click();
    await page
        .getByRole('option', { name: required(book.chapters[1]).title })
        .click();
    await dialog.getByRole('button', { name: 'Put back' }).click();

    await expect(
        page.getByText(`“${title}” is back in the book.`),
    ).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect
        .poll(async () => titlesOf(await readSnapshot(request)), {
            timeout: REBUILD_TIMEOUT_MS,
        })
        .toEqual(titlesOf(book));
    await expect(readStored(request, file)).resolves.toEqual(text);
});

test('the hidden marks of the text come out of a save unchanged', async ({
    book,
    page,
    request,
}) => {
    const { file } = writtenChapter(book);
    await saveText(
        request,
        file,
        (text) => `${text}\nیک **واژه پررنگ** و یک *واژه کج*.\n`,
    );
    const before = await readStored(request, file);
    const quote = required(/^> .+$/mu.exec(before.text)?.[0]);
    await page.goto(editHref(file));
    const content = page.locator('.cm-content');
    const quoteLine = content.locator('.cm-quote');
    const hidden = '.cm-hidden-mark';
    await expect(quoteLine).toHaveText(quote);
    await expect(quoteLine.locator(hidden)).toHaveText('>');
    await expect(quoteLine.locator(hidden)).toHaveCSS('font-size', '0px');
    await expect(
        content.locator('.cm-heading-2').first().locator(hidden),
    ).toHaveText('##');
    await expect(content.locator('.cm-list-sign').first()).toHaveAttribute(
        'data-sign',
        '•',
    );

    await quoteLine.click();
    await expect(quoteLine.locator(hidden)).toHaveCount(0);
    await page.keyboard.press('ControlOrMeta+Home');
    for (let line = 0; line < LINES_TO_WALK; line += 1) {
        await page.keyboard.press('ArrowDown');
    }
    await showEndOfText(page);
    await expect(
        content
            .locator('.cm-line')
            .filter({ hasText: 'واژه پررنگ' })
            .locator(hidden),
    ).toHaveText(['**', '**', '*', '*']);
    await page.keyboard.press('ControlOrMeta+Home');
    await quoteLine.click();
    await page.keyboard.press('End');
    await page.keyboard.type(` ${SENTENCE}`);
    await page.keyboard.press('ControlOrMeta+s');

    await expect(saveState(page)).toHaveText('Saved');
    const after = await readStored(request, file);
    expect(after.text).toBe(
        before.text.replace(quote, () => `${quote} ${SENTENCE}`),
    );
});

test('after a structure change the menus wait for the update, then work again', async ({
    book,
    page,
}) => {
    const { title } = staleChapter(book);
    await page.goto('/en/dashboard');
    await expect(entryRow(page, title)).toBeVisible();
    const gate = Promise.withResolvers<undefined>();
    await page.route('**/api/book/snapshot', async (route) => {
        await gate.promise;
        await route.continue();
    });

    await openEntryMenu(page, title);
    await page.getByRole('menuitem', { name: 'Move up' }).click();
    await expect(page.getByText(/^Moved “/u)).toBeVisible();
    await openEntryMenu(page, title);
    await expect(page.getByRole('menu')).toContainText(UPDATING);
    await expect(
        page.getByRole('menuitem', { name: 'Move up' }),
    ).toBeDisabled();
    await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(
        page.locator('#chapters').getByRole('button', { name: 'Add' }),
    ).toBeDisabled();

    gate.resolve(undefined);

    await expect(entryRow(page, title)).toHaveAttribute(
        'data-row',
        'chapter-4',
        { timeout: REBUILD_TIMEOUT_MS },
    );
    await openEntryMenu(page, title);
    await expect(page.getByRole('menu')).not.toContainText(UPDATING);
    await expect(page.getByRole('menuitem', { name: 'Move up' })).toBeEnabled();
});

test('starting a planned chapter opens its new file and marks it as written', async ({
    book,
    page,
    request,
}) => {
    const planned = required(book.chapters.find((entry) => entry.planned));
    await page.goto('/en/dashboard');
    await entryRow(page, planned.title)
        .getByRole('button', { name: 'Start writing' })
        .click();
    await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Start writing' })
        .click();

    await expect(page).toHaveURL(/\/en\/edit\?file=/u);
    await expect(page.locator('.cm-content')).toContainText(planned.title);
    await expect
        .poll(
            async () => {
                const { chapters } = await readSnapshot(request);
                return chapters[planned.number]?.planned;
            },
            { timeout: REBUILD_TIMEOUT_MS },
        )
        .toBe(false);
});

test('a broken table of contents keeps the last good PDF and says what is wrong', async ({
    book,
    page,
    request,
}) => {
    await saveText(request, MANIFEST_FILE, (text) =>
        text.replace('starting-out.md', 'gone.md'),
    );
    await page.goto('/en/dashboard');
    const problem = page.locator('#build');
    await expect(problem).toContainText('The PDF could not be updated', {
        timeout: REBUILD_TIMEOUT_MS,
    });
    await problem.getByRole('button', { name: 'Details' }).first().click();
    await expect(problem).toContainText('gone.md');
    const broken = await readSnapshot(request);
    expect(broken.version).toBe(book.version);

    await saveText(request, MANIFEST_FILE, (text) =>
        text.replace('gone.md', 'starting-out.md'),
    );
    await problem.getByRole('button', { name: 'Try again' }).click();

    await expect(page.getByText('The PDF is up to date.')).toBeVisible({
        timeout: REBUILD_TIMEOUT_MS,
    });
    await expect(problem).toBeHidden();
});
