import {
    type APIRequestContext,
    expect,
    type Locator,
    type Page,
    type Route,
    test as base,
} from '@playwright/test';
import { STALE_REFERENCE } from '~tests/stubs/sampleBook';

import { type BookSnapshot, MEMBER_HEADER } from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

import { READING_SITE, type Site } from './isolation';
import { restoreBook } from './sampleSite';

export interface SiteOptions {
    readonly site: Site;
}

interface StoredText {
    readonly sha256: string;
    readonly text: string;
}

const CONTENT = '/api/book/content';
const STILL_FRAMES = 10;
const READ_ONLY_POSTS = new Set(['/api/book/check']);
const SHAPE_ONLY = '3';
const IS_OVER = /Test ended|has been closed|has been disposed/u;

export const SNAPSHOT = '/api/book/snapshot';
export const VISITOR = { cookies: [], origins: [] };
export const VISIBLE_STAGE = '[data-slot="pdf-stage"][data-state="visible"]';

export const test = base.extend<
    {
        allowBookWrites: boolean;
        problems: string[];
        writeGuard: undefined;
    },
    SiteOptions & { book: BookSnapshot }
>({
    allowBookWrites: [false, { option: true }],
    book: [
        async ({ playwright, site }, provide) => {
            const request = await playwright.request.newContext({
                baseURL: site.address,
                storageState: site.state,
            });
            await provide(await readSnapshot(request));
            await request.dispose();
        },
        { scope: 'worker' },
    ],
    problems: async ({ page }, provide) => {
        const problems: string[] = [];
        page.on('pageerror', (error) => {
            problems.push(error.message);
        });
        page.on('console', (message) => {
            if (message.type() === 'error') problems.push(message.text());
        });
        await provide(problems);
        expect(problems, 'The browser console stays quiet').toEqual([]);
    },
    site: [READING_SITE, { option: true, scope: 'worker' }],
    writeGuard: [
        async ({ allowBookWrites, page, site }, provide) => {
            if (allowBookWrites) {
                await provide(undefined);
                await restoreBook(site);
                return;
            }
            const blocked: string[] = [];
            await page.route('**/api/book/**', async (route) => {
                const sent = route.request();
                const { pathname } = new URL(sent.url());
                if (sent.method() === 'GET' || READ_ONLY_POSTS.has(pathname)) {
                    await route.fallback();
                    return;
                }
                blocked.push(`${sent.method()} ${pathname}`);
                await route.abort('blockedbyclient');
            });
            await provide(undefined);
            expect(blocked, 'This test must not write the book').toEqual([]);
        },
        { auto: true },
    ],
});

export function answering(
    answer: (route: Route) => Promise<void>,
): (route: Route) => Promise<void> {
    return async (route) => {
        try {
            await answer(route);
        } catch (error) {
            if (!(error instanceof Error && IS_OVER.test(error.message))) {
                throw error;
            }
        }
    };
}

export async function chooseLanguage(page: Page, name: string): Promise<void> {
    await page.getByRole('button', { name: 'حساب و تنظیمات' }).click();
    await page.getByRole('menuitem', { name: /^زبان/u }).click();
    await page.getByRole('menuitemradio', { name }).click();
}

export function editHref(file: string, line?: number): string {
    const params = new URLSearchParams({ file });
    if (line !== undefined) params.set('line', String(line));
    return `/en/edit?${params.toString()}`;
}

export async function holdCode(page: Page) {
    const code = Promise.withResolvers<undefined>();
    await page.route('**/_next/static/**/*.js', async (route) => {
        await code.promise;
        await route.continue();
    });
    return code;
}

export async function loadedAhead(page: Page, path: string): Promise<void> {
    const shape = await page.waitForResponse(
        (response) =>
            new URL(response.url()).pathname === path &&
            response.request().headers()['next-router-prefetch'] === SHAPE_ONLY,
    );
    await shape.finished();
}

export async function openBook(page: Page, query: string): Promise<void> {
    await page.goto(`/en/book${query}`);
    await expect(
        page.locator(`${VISIBLE_STAGE} .page canvas`).first(),
    ).toBeVisible({ timeout: 45_000 });
}

export function pageInput(page: Page): Locator {
    return page.getByRole('textbox', { name: 'Page number' });
}

export async function readSnapshot(
    request: APIRequestContext,
): Promise<BookSnapshot> {
    const response = await request.get(SNAPSHOT);
    expect(response.status()).toBe(200);
    return bookSnapshotSchema.parse(await response.json());
}

export async function readStored(
    request: APIRequestContext,
    file: string,
): Promise<StoredText> {
    const { stored } = await readAsMember(request, file);
    return stored;
}

export function required<Value>(value: null | undefined | Value): Value {
    if (value === undefined || value === null) {
        throw new Error('The sample book has no such entry.');
    }
    return value;
}

export async function saveText(
    request: APIRequestContext,
    file: string,
    change: (text: string) => string,
): Promise<void> {
    const { memberId, stored } = await readAsMember(request, file);
    const saved = await request.put(CONTENT, {
        data: { file, sha256: stored.sha256, text: change(stored.text) },
        headers: { [MEMBER_HEADER]: memberId },
    });
    expect(saved.status()).toBe(200);
}

export function staleChapter(book: BookSnapshot) {
    return required(
        book.chapters.find(({ file }) => file === STALE_REFERENCE.file),
    );
}

export async function typeInEditor(page: Page, text: string): Promise<void> {
    await page.locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.type(text);
}

export function untilStill(scroller: Locator): Promise<void> {
    return scroller.evaluate(async (box, frames) => {
        let before = '';
        for (let still = 0; still < frames; still += 1) {
            await new Promise((resolve) => {
                requestAnimationFrame(resolve);
            });
            const { clientHeight, scrollHeight, scrollTop } = box;
            const now = [clientHeight, scrollHeight, scrollTop].join(' ');
            if (now !== before) still = 0;
            before = now;
        }
    }, STILL_FRAMES);
}

export function visiblePage(page: Page, number: number): Locator {
    return page.locator(
        `${VISIBLE_STAGE} .page[data-page-number="${String(number)}"] canvas`,
    );
}

export function writtenChapter(
    book: BookSnapshot,
): BookSnapshot['chapters'][number] & { readonly file: string } {
    const chapter = required(book.chapters.find(({ planned }) => !planned));
    return { ...chapter, file: required(chapter.file) };
}

async function readAsMember(request: APIRequestContext, file: string) {
    const response = await request.get(
        `${CONTENT}?${new URLSearchParams({ file }).toString()}`,
    );
    return {
        memberId: response.headers()[MEMBER_HEADER.toLowerCase()] ?? '',
        stored: (await response.json()) as StoredText,
    };
}

export { expect } from '@playwright/test';
