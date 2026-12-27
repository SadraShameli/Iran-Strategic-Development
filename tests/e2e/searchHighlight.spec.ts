import type { APIRequestContext, Page } from '@playwright/test';

import {
    firstHitIndex,
    type HighlightHit,
    parseHighlightResponse,
} from '~/components/book/highlights';
import type { BookSnapshot } from '~/lib/book/snapshot';

import {
    expect,
    pageInput,
    required,
    SNAPSHOT,
    test,
    VISIBLE_STAGE,
} from './support';

const HIGHLIGHT_API = '/api/book/highlight';
const WORD = 'پوشال';
const HIGHLIGHTED_PDF = /\/api\/book\/pdf\/[\da-f]{40}$/u;
const PLAIN_PDF = /\/api\/book\/pdf\/[\da-f]{64}$/u;
const MATCH_POSITION = /^(\d+) of \d+$/u;
const FIRST_PAGE = /pp?\.\D*(\d+)/u;

interface Watch {
    readonly plainPdfRequests: string[];
    readonly problems: string[];
}

async function drawnAndAskedAgain(page: Page): Promise<void> {
    await expect(
        page.locator(`${VISIBLE_STAGE} .page canvas`).first(),
    ).toBeVisible();
    await page.waitForResponse(`**${SNAPSHOT}`);
}

async function prepareHighlight(
    request: APIRequestContext,
    { version }: BookSnapshot,
): Promise<readonly HighlightHit[]> {
    const query = new URLSearchParams({ q: WORD, version: required(version) });
    const response = await request.get(`${HIGHLIGHT_API}?${query.toString()}`);
    expect(response.status()).toBe(200);
    return required(parseHighlightResponse(await response.json())).hits;
}

function watch(page: Page): Watch {
    const watched: Watch = { plainPdfRequests: [], problems: [] };
    page.on('console', (message) => {
        if (message.type() === 'error') watched.problems.push(message.text());
    });
    page.on('pageerror', (error) => {
        watched.problems.push(error.message);
    });
    page.on('request', (sent) => {
        if (PLAIN_PDF.test(sent.url())) {
            watched.plainPdfRequests.push(sent.url());
        }
    });
    return watched;
}

test('a search hit opens its page with the match highlighted', async ({
    book,
    page,
    request,
}) => {
    await prepareHighlight(request, book);
    const watched = watch(page);

    await page.goto(`/en/search?q=${encodeURIComponent(WORD)}`);
    const firstHit = page
        .getByRole('listbox', { name: 'Search results' })
        .getByRole('option')
        .first();
    await expect(firstHit.locator('mark').first()).toBeVisible();
    await page
        .getByRole('combobox', { name: 'Search the book' })
        .press('Enter');

    await expect(page).toHaveURL(/\/book\?page=\d+&q=/u);
    const requested = Number(new URL(page.url()).searchParams.get('page'));
    await expect(page.getByTestId('book-viewer')).toHaveAttribute(
        'data-source',
        HIGHLIGHTED_PDF,
        { timeout: 30_000 },
    );
    const bar = page.getByRole('toolbar', { name: 'Search highlights' });
    const position = bar.getByText(MATCH_POSITION);
    await expect(position).toBeVisible();
    const shown = Number(await pageInput(page).inputValue());
    expect(shown - requested).toBeGreaterThanOrEqual(0);
    expect(shown - requested).toBeLessThanOrEqual(2);

    const before = Number(MATCH_POSITION.exec(await position.innerText())?.[1]);
    await bar.getByRole('button', { name: 'Next match' }).click();
    await expect(position).toHaveText(
        new RegExp(`^${String(before + 1)} of `, 'u'),
    );

    await drawnAndAskedAgain(page);
    expect(watched.problems).toEqual([]);
    expect(watched.plainPdfRequests).toEqual([]);
});

test('another result for the same words moves the counter too', async ({
    book,
    page,
    request,
}) => {
    const hits = await prepareHighlight(request, book);
    const start = required(hits[0]).page;
    await page.goto(
        `/en/book?page=${String(start)}&q=${encodeURIComponent(WORD)}`,
    );
    const position = page
        .getByRole('toolbar', { name: 'Search highlights' })
        .getByText(MATCH_POSITION);
    await expect(position).toHaveText(`1 of ${String(hits.length)}`, {
        timeout: 30_000,
    });

    await page.keyboard.press('ControlOrMeta+k');
    const palette = page.getByRole('dialog', { name: 'Search the book' });
    await palette.getByRole('combobox').fill(WORD);
    const result = palette
        .getByRole('option')
        .filter({ has: page.locator('mark') })
        .last();
    await expect(result).toBeVisible();
    const asked = Number(FIRST_PAGE.exec(await result.innerText())?.[1]);
    await result.click();

    const index = required(firstHitIndex(hits, asked));
    await expect(position).toHaveText(
        `${String(index + 1)} of ${String(hits.length)}`,
    );
    const shown = required(hits[index]).page;
    expect(shown - asked).toBeLessThanOrEqual(2);
    const field = Number(await pageInput(page).inputValue());
    expect(field - shown).toBeGreaterThanOrEqual(0);
    expect(field - shown).toBeLessThanOrEqual(1);
});

test('opening a highlighted page directly loads only the highlighted PDF, quietly', async ({
    book,
    page,
    request,
}) => {
    const target = Math.min(12, book.book.pageCount);
    await prepareHighlight(request, book);
    const watched = watch(page);

    await page.goto(
        `/en/book?page=${String(target)}&q=${encodeURIComponent(WORD)}`,
    );

    await expect(page.getByTestId('book-viewer')).toHaveAttribute(
        'data-source',
        HIGHLIGHTED_PDF,
        { timeout: 30_000 },
    );
    await drawnAndAskedAgain(page);
    expect(watched.problems).toEqual([]);
    expect(watched.plainPdfRequests).toEqual([]);
    await expect(page.locator('[data-slot="pdf-stage"]')).toHaveCount(1);
});

test('a slow highlight shows the plain book first and marks it when it is ready', async ({
    page,
}) => {
    const gate = Promise.withResolvers<undefined>();
    await page.route(`**${HIGHLIGHT_API}?*`, async (route) => {
        await gate.promise;
        await route.continue();
    });
    await page.goto(`/en/book?page=7&q=${encodeURIComponent(WORD)}`);
    const viewer = page.getByTestId('book-viewer');

    await expect(viewer).toHaveAttribute('data-source', PLAIN_PDF);
    await expect(pageInput(page)).toHaveValue('7');
    gate.resolve(undefined);

    await expect(viewer).toHaveAttribute('data-source', HIGHLIGHTED_PDF, {
        timeout: 30_000,
    });
    await expect(
        page
            .getByRole('toolbar', { name: 'Search highlights' })
            .getByText(MATCH_POSITION),
    ).toBeVisible();
});

test('a search with too many matches keeps the plain book and says so', async ({
    page,
}) => {
    await page.goto(`/en/book?page=7&q=${encodeURIComponent('ا')}`);

    await expect(page.getByText('Too many matches to highlight')).toBeVisible({
        timeout: 30_000,
    });
    await expect(page.getByTestId('book-viewer')).toHaveAttribute(
        'data-source',
        PLAIN_PDF,
    );
});
