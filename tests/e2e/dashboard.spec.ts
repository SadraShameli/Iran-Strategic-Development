import type { Locator, Page } from '@playwright/test';

import { EntryKind } from '~/lib/book/snapshot';

import {
    expect,
    openBook,
    pageInput,
    required,
    test,
    visiblePage,
} from './support';

const HEADING_ROOM = 40;

async function distanceUnderHeader(
    page: Page,
    target: Locator,
): Promise<number> {
    const [header, box] = await Promise.all([
        page.locator('header').first().boundingBox(),
        target.boundingBox(),
    ]);
    return required(box).y - required(header).y - required(header).height;
}

test('the overview shows the book at a glance', async ({
    book,
    page,
    problems,
}) => {
    await page.goto('/en/dashboard?chapters-size=100');

    await expect(
        page.getByRole('heading', { level: 1, name: 'Overview' }),
    ).toBeVisible();
    const pagesCard = page.locator('[data-slot="card"]').filter({
        has: page.locator('[data-slot="card-description"]', {
            hasText: /^Pages$/u,
        }),
    });
    await expect(pagesCard).toContainText(String(book.book.pageCount));
    await expect(page.locator('tbody tr[data-row^="chapter-"]')).toHaveCount(
        book.chapters.length,
    );
    await expect(page.locator('tbody tr[data-row^="note-"]')).toHaveCount(
        book.notes.length,
    );
    await expect(page.locator('h2[lang="fa"]')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(problems).toEqual([]);
});

test('the charts tell the words per chapter and the progress per part', async ({
    book,
    page,
}) => {
    await page.setViewportSize({ height: 1000, width: 1440 });
    await page.goto('/en/dashboard');
    const written = book.chapters.filter(({ planned }) => !planned);
    const lengths = page.getByRole('list', { name: 'Words per chapter' });
    const progress = page.getByRole('list', { name: 'Progress per part' });

    await expect(lengths.getByRole('listitem')).toHaveCount(written.length);
    for (const { title, words } of written) {
        await expect(
            lengths.getByRole('listitem').filter({ hasText: title }),
        ).toContainText(`${words.toLocaleString('en-US')} words`);
    }
    await expect(
        page.locator('.recharts-bar-rectangle path').first(),
    ).toBeVisible();
    const second = progress.getByRole('listitem').filter({
        hasText: required(book.parts[1]).title,
    });
    await expect(second).toContainText('2 of 4');

    await second.getByRole('link').click();
    await expect(page).toHaveURL(/chapters-is-part=2#chapters$/u);
    await expect(page.locator('#chapters tbody tr[data-planned]')).toHaveCount(
        4,
    );
});

test('a part in the Persian overview leads to its chapters in the table, every time', async ({
    page,
}) => {
    await page.setViewportSize({ height: 700, width: 1440 });
    await page.goto('/dashboard');
    const table = page.locator('#chapters');
    const part = page
        .getByRole('list', { name: 'پیشرفت هر بخش' })
        .getByRole('listitem')
        .nth(1)
        .getByRole('link');
    await expect(table.locator('tbody tr[data-planned]')).toHaveCount(10);

    for (let visit = 0; visit < 2; visit += 1) {
        await part.scrollIntoViewIfNeeded();
        await expect(table).not.toBeInViewport({ ratio: 0.5 });
        await part.click();

        await expect(page).toHaveURL(
            /\/dashboard\?chapters-is-part=2#chapters$/u,
        );
        await expect(table.locator('tbody tr[data-planned]')).toHaveCount(4);
        await expect
            .poll(() => distanceUnderHeader(page, table))
            .toBeLessThan(HEADING_ROOM);
        expect(await distanceUnderHeader(page, table)).toBeGreaterThanOrEqual(
            0,
        );
    }
});

test('the sidebar holds the search, the pages and the account', async ({
    page,
}) => {
    await page.goto('/en/dashboard');
    const sidebar = page.locator('[data-slot="sidebar-container"]');
    const field = sidebar.getByRole('button', { name: /Search/u });
    await expect(field).toBeVisible();
    for (const name of ['Overview', 'Book', 'Editor', 'Search', 'Research']) {
        await expect(
            sidebar.getByRole('link', { exact: true, name }),
        ).toBeVisible();
    }
    await expect(
        sidebar.getByRole('link', { exact: true, name: 'Overview' }),
    ).toHaveAttribute('aria-current', 'page');

    await sidebar.getByRole('button', { name: 'Account and settings' }).click();
    const menu = page.getByRole('menu', { name: 'Account and settings' });
    await expect(
        menu.getByRole('menuitem', { name: 'Public website' }),
    ).toHaveAttribute('href', '/en');
    await page.keyboard.press('Escape');

    await field.click();
    await expect(
        page.getByRole('dialog', { name: 'Search the book' }),
    ).toBeVisible();
});

test('the sidebar outline opens every part and a chapter at its first page', async ({
    book,
    page,
}) => {
    const chapter = required(book.chapters.at(-1));

    await page.goto('/en/dashboard');
    const partToggles = page.locator(
        '[data-outline-row] > button[data-sidebar="menu-button"]',
    );
    await expect(partToggles).toHaveCount(
        book.entries.filter((entry) => entry.kind === EntryKind.Part).length,
    );
    const toggles = await partToggles.all();
    for (const toggle of toggles) {
        if ((await toggle.getAttribute('data-state')) === 'closed') {
            await toggle.click();
        }
    }
    await expect(page.locator('[data-outline="chapter"]')).toHaveCount(
        book.chapters.length,
    );
    await expect(page.locator('[data-outline="note"]')).toHaveCount(
        book.notes.length,
    );
    await page
        .locator(
            `[data-outline-key="chapter-${String(chapter.number)}"] > [data-outline-row] > a`,
        )
        .click();

    await expect(page).toHaveURL(/\/book\?(?:chapter|page)=/u);
    await expect(pageInput(page)).toHaveValue(String(chapter.pages.start));
    await expect(visiblePage(page, chapter.pages.start)).toBeVisible();
});

test('the page links stay in view while the outline shows the place you read', async ({
    book,
    page,
}) => {
    await page.setViewportSize({ height: 600, width: 1440 });
    const last = required(book.chapters.at(-1));
    await openBook(page, `?chapter=${String(last.number)}`);
    const sidebar = page.locator('[data-slot="sidebar-container"]');

    await expect(sidebar.locator('[aria-current="location"]')).toBeInViewport();
    for (const name of ['Overview', 'Book', 'Editor', 'Research', 'Search']) {
        await expect(
            sidebar.getByRole('link', { exact: true, name }),
        ).toBeInViewport();
    }
});

test('a note deep link opens the note at its first page', async ({
    book,
    page,
}) => {
    const note = required(book.notes[0]);

    await openBook(page, `?note=${String(note.number)}`);

    await expect(pageInput(page)).toHaveValue(String(note.pages.start));
});

test('⌘K opens the palette and jumps to a page number', async ({
    book,
    page,
}) => {
    await page.goto('/en/dashboard');
    await expect(page.locator('tbody tr').first()).toBeVisible();

    await page.keyboard.press('ControlOrMeta+k');
    const dialog = page.getByRole('dialog', { name: 'Search the book' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[cmdk-item]')).toHaveCount(
        book.chapters.length + book.notes.length,
    );

    await dialog.getByRole('combobox').fill('3');
    await expect(dialog.locator('[cmdk-item]').first()).toHaveText(
        'Go to page 3',
    );
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/book\?page=3$/u);
    await expect(pageInput(page)).toHaveValue('3');
});

test('the search page offers the match modes and filters', async ({
    book,
    page,
}) => {
    await page.goto('/en/search');

    await expect(
        page.getByRole('combobox', { name: 'Search the book' }),
    ).toBeFocused();
    await expect(page.getByRole('radio', { name: 'Contains' })).toHaveAttribute(
        'aria-checked',
        'true',
    );
    await page.getByRole('combobox', { name: 'Search in' }).click();
    const written = [...book.chapters, ...book.notes].filter(
        (entry) => !entry.planned,
    );
    await expect(page.getByRole('option')).toHaveCount(written.length + 1);
    await page.keyboard.press('Escape');
    await expect(
        page.getByRole('combobox', { name: 'Kind of text' }),
    ).toBeVisible();
});
