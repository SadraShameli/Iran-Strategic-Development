import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import type { Locator, Page, Route } from '@playwright/test';

import { E2E_DIST_DIR, repositoryRoot } from './isolation';
import {
    answering,
    expect,
    openBook,
    pageInput,
    SNAPSHOT,
    test,
    VISIBLE_STAGE,
    visiblePage,
} from './support';

type Answer = (route: Route) => Promise<void>;
type Requested = (url: URL) => boolean;

const CHUNKS = path.join(repositoryRoot, E2E_DIST_DIR, 'static', 'chunks');
const ADDRESS = '/en/book?page=3';
const NEW_VERSION = 'b'.repeat(64);

const refuse: Answer = (route) => route.abort('connectionfailed');
const breakDown: Answer = (route) => route.fulfill({ body: '', status: 500 });
const cutShort: Answer = answering(async (route) => {
    const response = await route.fetch();
    const body = await response.body();
    await route.fulfill({
        body: body.subarray(0, Math.floor(body.length / 2)),
        contentType: 'application/pdf',
    });
});

const PARTS: Readonly<Record<string, () => Promise<Requested>>> = {
    'the PDF': () => Promise.resolve(isPdf),
    'the starter of the worker': () =>
        Promise.resolve(({ pathname }) =>
            pathname.includes('/turbopack-worker-'),
        ),
    'the style of the viewer': () => chunksWith('.pdfViewer'),
    'the viewer itself': () => chunksWith('PDFPageView'),
    'the worker': () => chunksWith('initializeFromPort(self)'),
};
const FAULTS: Readonly<Record<string, Answer>> = {
    'is refused': breakDown,
    'never arrives': refuse,
};

async function chunksWith(text: string): Promise<Requested> {
    const names = await readdir(CHUNKS);
    const files = await Promise.all(
        names
            .filter((name) => /\.(?:css|js)$/u.test(name))
            .map(async (name) => ({
                name,
                text: await readFile(path.join(CHUNKS, name), 'utf8'),
            })),
    );
    const wanted = new Set(
        files
            .filter((file) => file.text.includes(text))
            .map(({ name }) => name),
    );
    expect(wanted.size, `a file of the site with ${text}`).toBeGreaterThan(0);
    return ({ pathname }) => wanted.has(path.basename(pathname));
}

function isPdf({ pathname }: URL): boolean {
    return pathname.startsWith('/api/book/pdf/');
}

function failure(page: Page): Locator {
    return page
        .getByRole('alert')
        .filter({ hasText: 'The PDF could not be shown' });
}

function staleNotice(page: Page): Locator {
    return page
        .getByRole('alert')
        .filter({ hasText: 'The PDF could not be updated.' });
}

async function breakWhile(
    page: Page,
    isPart: Requested,
    isBroken: () => boolean,
    answer = refuse,
): Promise<void> {
    await page.route(isPart, (route) =>
        isBroken() ? answer(route) : route.fallback(),
    );
}

async function tryAgain(message: Locator): Promise<void> {
    await message.getByRole('button', { name: 'Try again' }).click();
}

for (const [part, findPart] of Object.entries(PARTS)) {
    for (const [fault, answer] of Object.entries(FAULTS)) {
        test(`${part} ${fault}: the reader is told and can try again`, async ({
            page,
            problems,
        }) => {
            let isBroken = true;
            await breakWhile(page, await findPart(), () => isBroken, answer);
            await page.goto(ADDRESS);
            await expect(failure(page)).toBeVisible();

            isBroken = false;
            await tryAgain(failure(page));

            await expect(visiblePage(page, 3)).toBeVisible();
            await expect(failure(page)).toHaveCount(0);
            problems.length = 0;
        });
    }

    test(`${part} is still on its way: a grey shape and no message`, async ({
        page,
    }) => {
        const asked = Promise.withResolvers<undefined>();
        const arrival = Promise.withResolvers<undefined>();
        await page.route(await findPart(), async (route) => {
            asked.resolve(undefined);
            await arrival.promise;
            await route.fallback();
        });
        await page.goto(ADDRESS, { waitUntil: 'commit' });
        await asked.promise;

        await expect(
            page.locator('main [aria-busy="true"]').last(),
        ).toBeVisible();
        await expect(page.locator(VISIBLE_STAGE)).toHaveCount(0);
        await expect(failure(page)).toHaveCount(0);

        arrival.resolve(undefined);
        await expect(visiblePage(page, 3)).toBeVisible();
    });
}

test('half a PDF is no book', async ({ page, problems }) => {
    let isBroken = true;
    await breakWhile(page, isPdf, () => isBroken, cutShort);
    await page.goto(ADDRESS);
    await expect(failure(page)).toBeVisible();

    isBroken = false;
    await tryAgain(failure(page));

    await expect(visiblePage(page, 3)).toBeVisible();
    problems.length = 0;
});

test('a part that stays away loads the page anew, once for each press', async ({
    page,
    problems,
}) => {
    let isBroken = true;
    const isViewer = await chunksWith('PDFPageView');
    await breakWhile(page, isViewer, () => isBroken);
    await page.goto(ADDRESS);
    await expect(failure(page)).toBeVisible();

    await Promise.all([page.waitForEvent('load'), tryAgain(failure(page))]);
    await expect(failure(page)).toBeVisible();

    isBroken = false;
    await tryAgain(failure(page));
    await expect(visiblePage(page, 3)).toBeVisible();
    problems.length = 0;
});

test('a script of the page itself that stays away is told without a press', async ({
    page,
    problems,
}) => {
    let isBroken = true;
    await breakWhile(
        page,
        ({ pathname }) => /\/turbopack-(?!worker-)[^/]+\.js$/u.test(pathname),
        () => isBroken,
    );
    await page.goto(ADDRESS);
    const message = page.locator('#missing-part');
    await expect(message).toBeVisible();
    await expect(message).toContainText('did not arrive');

    isBroken = false;
    await message.getByRole('button', { name: 'Reload' }).click();

    await expect(visiblePage(page, 3)).toBeVisible();
    await expect(message).toBeHidden();
    problems.length = 0;
});

test('an open book needs no line for its later pages', async ({
    book,
    context,
    page,
    problems,
}) => {
    await openBook(page, '?page=3');
    await context.setOffline(true);

    await page.keyboard.press('End');

    await expect(visiblePage(page, book.book.pageCount)).toBeInViewport();
    await context.setOffline(false);
    problems.length = 0;
});

test('the next chapter that does not arrive leaves this one and is tried again', async ({
    page,
    problems,
}) => {
    await page.setViewportSize({ height: 900, width: 1600 });
    await openBook(page, '?page=4');
    const viewer = page.getByTestId('book-viewer');
    await page
        .getByRole('radio', { name: 'Show the pages of this chapter' })
        .click();
    await expect(page.getByText('Only this chapter')).toBeVisible();
    await expect(page.locator(`${VISIBLE_STAGE} .page`)).toHaveCount(2);
    let isBroken = true;
    await breakWhile(page, isPdf, () => isBroken);

    await page.getByRole('button', { exact: true, name: 'Next page' }).click();
    await expect(staleNotice(page)).toBeVisible();
    await expect(viewer.locator('.page canvas').first()).toBeVisible();
    await expect(pageInput(page)).toHaveValue('4');

    isBroken = false;
    await tryAgain(staleNotice(page));
    await expect(pageInput(page)).toHaveValue('5');
    await expect(staleNotice(page)).toHaveCount(0);
    problems.length = 0;
});

test('a new build that does not arrive leaves the earlier pages and is tried again', async ({
    book,
    page,
    problems,
}) => {
    let isBuilt = false;
    let isBroken = true;
    await page.route(
        `**${SNAPSHOT}`,
        answering(async (route) => {
            if (!isBuilt) {
                await route.fallback();
                return;
            }
            const response = await route.fetch();
            await route.fulfill({
                json: {
                    ...((await response.json()) as object),
                    version: NEW_VERSION,
                },
            });
        }),
    );
    await page.route(
        `**/api/book/pdf/${NEW_VERSION}`,
        answering(async (route) => {
            if (isBroken) {
                await refuse(route);
                return;
            }
            const url = new URL(
                `/api/book/pdf/${String(book.version)}`,
                route.request().url(),
            );
            await route.fulfill({
                response: await route.fetch({ url: url.href }),
            });
        }),
    );
    await openBook(page, '?page=3');
    isBuilt = true;

    await expect(staleNotice(page)).toBeVisible({ timeout: 40_000 });
    await expect(visiblePage(page, 3)).toBeVisible();

    isBroken = false;
    await tryAgain(staleNotice(page));
    await expect(page.getByTestId('book-viewer')).toHaveAttribute(
        'data-source',
        `/api/book/pdf/${NEW_VERSION}`,
    );
    await expect(visiblePage(page, 3)).toBeVisible();
    await expect(staleNotice(page)).toHaveCount(0);
    problems.length = 0;
});
