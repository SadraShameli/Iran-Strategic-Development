import {
    type APIRequestContext,
    expect,
    type Locator,
    type Page,
    test as base,
} from '@playwright/test';
import { STALE_REFERENCE } from '~tests/stubs/sampleBook';

import { type BookSnapshot, BuildState } from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

import { E2E_ADDRESS } from './isolation';
import { restoreSample } from './sampleSite';

const builtSchema = bookSnapshotSchema.pick({ build: true });
const READ_ONLY_POSTS = new Set(['/api/book/check']);
const REBUILD_TIMEOUT_MS = 60_000;

export const VISIBLE_STAGE = '[data-slot="pdf-stage"][data-state="visible"]';

export const test = base.extend<
    {
        allowBookWrites: boolean;
        problems: string[];
        writeGuard: undefined;
    },
    { book: BookSnapshot }
>({
    allowBookWrites: [false, { option: true }],
    book: [
        async ({ playwright }, provide) => {
            const request = await playwright.request.newContext({
                baseURL: E2E_ADDRESS,
            });
            await restoreBook(request);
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
    writeGuard: [
        async ({ allowBookWrites, page, request }, provide) => {
            if (allowBookWrites) {
                await provide(undefined);
                await restoreBook(request);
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

export function editHref(file: string, line?: number): string {
    const params = new URLSearchParams({ file });
    if (line !== undefined) params.set('line', String(line));
    return `/en/edit?${params.toString()}`;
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
    const response = await request.get('/api/book/snapshot');
    expect(response.status()).toBe(200);
    return bookSnapshotSchema.parse(await response.json());
}

export async function readStored(
    request: APIRequestContext,
    file: string,
): Promise<{ readonly sha256: string; readonly text: string }> {
    const response = await request.get(
        `/api/book/content?${new URLSearchParams({ file }).toString()}`,
    );
    return (await response.json()) as { sha256: string; text: string };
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
    const { sha256, text } = await readStored(request, file);
    const saved = await request.put('/api/book/content', {
        data: { file, sha256, text: change(text) },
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

async function restoreBook(request: APIRequestContext): Promise<void> {
    await restoreSample();
    const built = await request.post('/api/book/build', {
        data: {},
        timeout: REBUILD_TIMEOUT_MS,
    });
    expect(built.status()).toBe(200);
    const { build } = builtSchema.parse(await built.json());
    expect(build.state, JSON.stringify(build.diagnostics)).toBe(
        BuildState.Succeeded,
    );
}

export { expect } from '@playwright/test';
