import type { Page } from '@playwright/test';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import {
    BUILDING_HEADER,
    MEMBER_HEADER,
    ORDER_HEADER,
} from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

import { endLogin, logIn, OTHER_MEMBER } from './sampleSite';
import {
    editHref,
    expect,
    openBook,
    pageInput,
    readSnapshot,
    readStored,
    required,
    saveText,
    SNAPSHOT,
    staleChapter,
    test,
    typeInEditor,
    visiblePage,
    VISITOR,
} from './support';

const PAGE_THAT_ASKS_NOTHING = '/en/contact';
const SENTENCE = 'جمله‌ای که نباید ذخیره شود';

test.use({ allowBookWrites: true });

async function askForBook(page: Page) {
    const answer = await page.evaluate(askInPage, SNAPSHOT);
    const { data } = bookSnapshotSchema.safeParse(JSON.parse(answer.text));
    return {
        ...answer,
        building: answer.headers[BUILDING_HEADER.toLowerCase()],
        isFinished: (data?.version ?? null) !== null,
        order: answer.headers[ORDER_HEADER.toLowerCase()],
    };
}

async function askInPage(url: string) {
    const { href } = new URL(url, location.href);
    const timed = new Promise<PerformanceResourceTiming>((resolve) => {
        new PerformanceObserver((list, observer) => {
            const [timing] = list.getEntriesByName(href);
            if (!(timing instanceof PerformanceResourceTiming)) return;
            observer.disconnect();
            resolve(timing);
        }).observe({ type: 'resource' });
    });
    const response = await fetch(href, { cache: 'no-cache' });
    const text = await response.text();
    const { encodedBodySize, transferSize } = await timed;
    return {
        headers: Object.fromEntries(response.headers),
        sent: transferSize,
        status: response.status,
        stored: encodedBodySize,
        text,
    };
}

async function versionsOf(page: Page, file: string): Promise<unknown> {
    const query = new URLSearchParams({ file }).toString();
    const response = await page.request.get(`/api/book/history?${query}`);
    expect(response.status()).toBe(200);
    return response.json();
}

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

test.describe('with a login of its own', () => {
    test.use({ storageState: VISITOR });

    test('a page of one member saves nothing once another member is logged in', async ({
        book,
        context,
        page,
    }) => {
        const file = required(staleChapter(book).file);
        await page.goto('/en/login');
        await logIn(page);
        await expect(page).toHaveURL(/\/en\/dashboard$/u);
        await page.goto(editHref(file));
        await typeInEditor(page, `\n${SENTENCE}`);
        const before = await versionsOf(page, file);

        const other = await context.newPage();
        await other.goto('/en/dashboard');
        await other
            .getByRole('button', { name: 'Account and settings' })
            .click();
        await other.getByRole('menuitem', { name: 'Log out' }).click();
        await expect(other).toHaveURL(/\/en$/u);
        await other.goto('/en/login');
        await logIn(other, OTHER_MEMBER);
        await expect(other).toHaveURL(/\/en\/dashboard$/u);
        await page.bringToFront();
        const refused = page.waitForResponse(
            (response) => response.request().method() === 'PUT',
        );
        await page.locator('.cm-content').click();
        await page.keyboard.press('ControlOrMeta+s');
        const answer = await refused;

        expect(answer.status()).toBe(401);
        const link = page
            .locator('[data-slot="ended-login"]')
            .getByRole('link');
        await expect(link).toBeVisible();
        await page.waitForResponse('**/api/book/content?*');
        await expect(link).toBeVisible();
        await expect(page.locator('.cm-content')).toContainText(SENTENCE);
        const stored = await readStored(other.request, file);
        expect(stored.text).not.toContain(SENTENCE);
        await expect(versionsOf(other, file)).resolves.toEqual(before);
    });

    test('the browser keeps the book, asks each time, and gives it to nobody without a login', async ({
        context,
        page,
        site,
    }) => {
        await page.goto('/en/login');
        await logIn(page);
        await expect(page).toHaveURL(/\/en\/dashboard$/u);
        await page.goto(PAGE_THAT_ASKS_NOTHING);
        await expect
            .poll(async () => {
                const { building, isFinished } = await askForBook(page);
                return { building, isFinished };
            })
            .toEqual({ building: 'false', isFinished: true });

        const kept = await askForBook(page);
        expect(kept.isFinished).toBe(true);
        expect(kept.sent).toBeLessThan(kept.stored);
        expect(kept.headers['cache-control']).toBe('private, no-cache');

        const saved = await page.evaluate(
            async ({ file, header, url }) => {
                const query = new URLSearchParams({ file }).toString();
                const opened = await fetch(`${url}?${query}`);
                const { sha256, text } = (await opened.json()) as {
                    sha256: string;
                    text: string;
                };
                const answer = await fetch(url, {
                    body: JSON.stringify({ file, sha256, text: `${text}\n` }),
                    headers: {
                        'Content-Type': 'application/json',
                        [header]: opened.headers.get(header) ?? '',
                    },
                    method: 'PUT',
                });
                return (await answer.json()) as { sha256: string };
            },
            {
                file: MANIFEST_FILE,
                header: MEMBER_HEADER,
                url: '/api/book/content',
            },
        );
        const updating = await askForBook(page);
        expect(updating.headers.etag).toBe(kept.headers.etag);
        expect(updating.sent).toBeLessThan(updating.stored);
        expect(kept.order).not.toBe(saved.sha256);
        expect([updating.building, updating.order]).toEqual([
            'true',
            saved.sha256,
        ]);

        await endLogin(context, site);
        const refused = await askForBook(page);
        expect(refused.status).toBe(401);
        expect(refused.isFinished).toBe(false);
        expect(refused.text).not.toContain('chapters');
        expect(refused.headers['cache-control']).toBe('no-store');
    });
});
