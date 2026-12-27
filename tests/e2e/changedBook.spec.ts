import type { BrowserContext, Page } from '@playwright/test';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import {
    BUILDING_HEADER,
    MEMBER_HEADER,
    ORDER_HEADER,
} from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

import { expectAccessible } from './accessibility';
import type { Site } from './isolation';
import { endLogin, logIn, MEMBER, OTHER_MEMBER } from './sampleSite';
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
const OTHER_SENTENCE = 'یادداشت تازه باغبان';
const DRAFTS = 'editor-draft:';
const NOT_YOURS = 'This page was opened for another member';
const COVER = '[data-slot="cover"]';
const FRESH_PAGE = 'Reload';
const KEPT_FOR_ANOTHER = 'Another member has unsaved changes to this text';
const WRITER_UNKNOWN = 'It is not known who wrote these changes';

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

function draftsIn(page: Page): Promise<string[]> {
    return page.evaluate(
        (prefix) =>
            Object.entries(localStorage)
                .filter(([key]) => key.startsWith(prefix))
                .map(([, draft]) => String(draft)),
        DRAFTS,
    );
}

function editorText(page: Page) {
    return page.locator('.cm-content');
}

async function expectOwnDraft(page: Page): Promise<void> {
    const memberId = await memberIdIn(page);
    expect(memberId).not.toBe('');
    await expect
        .poll(async () => {
            const drafts = await draftsIn(page);
            return drafts.map(
                (draft) => (JSON.parse(draft) as { member?: string }).member,
            );
        })
        .toEqual([memberId]);
}

async function goToEnd(page: Page): Promise<void> {
    await editorText(page).click();
    await page.keyboard.press('ControlOrMeta+End');
}

async function logInBehind(
    { request }: BrowserContext,
    { address }: Site,
    { email, password }: typeof MEMBER | typeof OTHER_MEMBER,
): Promise<void> {
    const answer = await request.post('/api/auth/sign-in/email', {
        data: { email, password },
        headers: { Origin: address },
    });
    expect(answer.status()).toBe(200);
}

async function memberIdIn(page: Page): Promise<string> {
    const answered = await page.request.get(SNAPSHOT);
    return answered.headers()[MEMBER_HEADER.toLowerCase()] ?? '';
}

function saveIn(page: Page) {
    const answer = page.waitForResponse(
        (response) => response.request().method() === 'PUT',
    );
    return {
        answer,
        press: () => page.keyboard.press('ControlOrMeta+s'),
    };
}

async function versionsOf(page: Page, file: string) {
    const query = new URLSearchParams({ file }).toString();
    const response = await page.request.get(`/api/book/history?${query}`);
    expect(response.status()).toBe(200);
    return (await response.json()) as {
        readonly versions: readonly { readonly author: string }[];
    };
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

    test('a page of one member shows and saves nothing once another member is logged in', async ({
        book,
        context,
        page,
        site,
    }) => {
        const file = required(staleChapter(book).file);
        await page.goto('/en/login');
        await logIn(page);
        await expect(page).toHaveURL(/\/en\/dashboard$/u);
        await page.goto(editHref(file));
        await typeInEditor(page, `\n${SENTENCE}`);
        await expect.poll(() => draftsIn(page)).toHaveLength(1);
        const memberId = await memberIdIn(page);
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

        const cover = page.getByRole('alertdialog', { name: NOT_YOURS });
        await expect(cover).toBeVisible();
        await expect(editorText(page)).toBeHidden();
        await expect(editorText(page)).toContainText(SENTENCE);
        await expectAccessible(page, { within: COVER });
        const refused = await page.request.put('/api/book/content', {
            data: { file, sha256: null, text: SENTENCE },
            headers: { [MEMBER_HEADER]: memberId },
        });
        expect(refused.status()).toBe(401);
        await page.keyboard.press('Escape');
        await expect(cover).toBeVisible();
        const stored = await readStored(other.request, file);
        expect(stored.text).not.toContain(SENTENCE);
        await expect(versionsOf(other, file)).resolves.toEqual(before);

        const asked: string[] = [];
        page.on('dialog', (dialog) => {
            asked.push(dialog.type());
            void dialog.accept();
        });
        await cover.getByRole('button', { name: FRESH_PAGE }).click();
        await expect(page.getByText(KEPT_FOR_ANOTHER)).toBeVisible();
        await expect(editorText(page)).not.toContainText(SENTENCE);
        await expect(page.getByRole('button', { name: 'Restore' })).toHaveCount(
            0,
        );
        expect(asked).toEqual([]);

        await logInBehind(context, site, MEMBER);
        await page.reload();
        await page.getByRole('button', { name: 'Restore' }).click();
        await goToEnd(page);
        await expect(editorText(page)).toContainText(SENTENCE);
    });

    test('a title of one member asks before it goes for another member', async ({
        context,
        page,
        site,
    }) => {
        await logInBehind(context, site, MEMBER);
        await page.goto('/en/dashboard');
        await page.getByRole('button', { exact: true, name: 'Add' }).click();
        const title = page.getByRole('textbox', { exact: true, name: 'Title' });
        await title.fill(SENTENCE);

        await logInBehind(context, site, OTHER_MEMBER);
        const cover = page.getByRole('alertdialog', { name: NOT_YOURS });
        await expect(cover).toBeVisible();
        await expect(title).toBeHidden();
        await cover.getByRole('button', { name: FRESH_PAGE }).click();
        const question = page.getByRole('alertdialog', {
            name: 'Discard what was typed?',
        });
        await expect(question).toBeVisible();
        await expectAccessible(page, { within: COVER });
        await question.getByRole('button', { name: 'Go back' }).click();
        await expect(cover).toBeVisible();

        await logInBehind(context, site, MEMBER);
        await expect(cover).toBeHidden();
        await expect(title).toHaveValue(SENTENCE);

        await logInBehind(context, site, OTHER_MEMBER);
        await cover.getByRole('button', { name: FRESH_PAGE }).click();
        await question.getByRole('button', { name: 'Discard' }).click();
        await expect(page.getByText(OTHER_MEMBER.email)).toBeVisible();
        await expect(title).toHaveCount(0);
    });

    test('the member goes on in the open page after logging in again', async ({
        book,
        context,
        page,
        site,
    }) => {
        const file = required(staleChapter(book).file);
        await logInBehind(context, site, MEMBER);
        await page.goto(editHref(file));
        await typeInEditor(page, `\n${SENTENCE}`);
        await logInBehind(context, site, OTHER_MEMBER);
        const cover = page.getByRole('alertdialog', { name: NOT_YOURS });
        await expect(cover).toBeVisible();
        await expect(editorText(page)).toBeHidden();

        await logInBehind(context, site, MEMBER);
        await expect(cover).toBeHidden();
        await expect(editorText(page)).toBeFocused();
        await typeInEditor(page, ' و باز');
        const save = saveIn(page);
        await save.press();

        expect((await save.answer).status()).toBe(200);
        const stored = await readStored(page.request, file);
        expect(stored.text).toContain(`${SENTENCE} و باز`);
        const { versions } = await versionsOf(page, file);
        expect(versions[0]?.author).toBe(MEMBER.name);
    });

    test('an unsaved text waits in the browser for the member who wrote it', async ({
        book,
        context,
        page,
        site,
    }) => {
        const file = required(staleChapter(book).file);
        await logInBehind(context, site, MEMBER);
        await page.goto(editHref(file));
        await typeInEditor(page, `\n${SENTENCE}`);
        await expect.poll(() => draftsIn(page)).toHaveLength(1);
        const kept = await draftsIn(page);
        await page.close();

        await logInBehind(context, site, OTHER_MEMBER);
        const other = await context.newPage();
        await other.goto(editHref(file));
        await expect(other.getByText(KEPT_FOR_ANOTHER)).toBeVisible();
        await expect(
            other.getByRole('button', { name: 'Restore' }),
        ).toHaveCount(0);
        await typeInEditor(other, `\n${OTHER_SENTENCE}`);
        await expect(editorText(other)).toContainText(OTHER_SENTENCE);
        await expect(editorText(other)).not.toContainText(SENTENCE);
        const save = saveIn(other);
        await save.press();
        expect((await save.answer).status()).toBe(200);
        const stored = await readStored(other.request, file);
        expect(stored.text).toContain(OTHER_SENTENCE);
        expect(stored.text).not.toContain(SENTENCE);
        const { versions } = await versionsOf(other, file);
        expect(versions[0]?.author).toBe(OTHER_MEMBER.name);
        await expect.poll(() => draftsIn(other)).toEqual(kept);

        await logInBehind(context, site, MEMBER);
        const back = await context.newPage();
        await back.goto(editHref(file));
        await expect(back.getByText(KEPT_FOR_ANOTHER)).toBeHidden();
        await back.getByRole('button', { name: 'Restore' }).click();
        await goToEnd(back);
        await expect(editorText(back)).toContainText(SENTENCE);
    });

    test('a draft of an unknown writer can be left for that writer', async ({
        book,
        context,
        page,
        site,
    }) => {
        const file = required(staleChapter(book).file);
        await logInBehind(context, site, OTHER_MEMBER);
        await page.goto(PAGE_THAT_ASKS_NOTHING);
        const { sha256, text } = await readStored(page.request, file);
        const draft = JSON.stringify({
            baseSha: sha256,
            savedAt: new Date().toISOString(),
            text: `${text}\n${SENTENCE}`,
        });
        await page.evaluate(
            ([key, value]) => {
                localStorage.setItem(key, value);
            },
            [`${DRAFTS}${file}#earlier`, draft] as const,
        );

        await page.goto(editHref(file));
        await expect(page.getByText(WRITER_UNKNOWN)).toBeVisible();
        await page.getByRole('button', { name: 'Leave them' }).click();
        await expect(page.getByText(WRITER_UNKNOWN)).toBeHidden();
        await typeInEditor(page, `\n${OTHER_SENTENCE}`);
        const save = saveIn(page);
        await save.press();
        expect((await save.answer).status()).toBe(200);
        await expect.poll(() => draftsIn(page)).toEqual([draft]);

        await logInBehind(context, site, MEMBER);
        const writer = await context.newPage();
        await writer.goto(editHref(file));
        await writer.getByRole('button', { name: 'Restore' }).click();
        await goToEnd(writer);
        await expect(editorText(writer)).toContainText(SENTENCE);
        await expectOwnDraft(writer);
    });

    test('a workspace that was left opens again for the member who is logged in now', async ({
        book,
        context,
        page,
        site,
    }) => {
        const { file, title } = staleChapter(book);
        await logInBehind(context, site, MEMBER);
        await page.goto('/en/dashboard');
        await page
            .getByRole('button', { name: 'Account and settings' })
            .click();
        await page.getByRole('menuitem', { name: 'Public website' }).click();
        await expect(page).toHaveURL(/\/en$/u);

        await logInBehind(context, site, OTHER_MEMBER);
        await page
            .getByRole('button', { name: 'Account and settings' })
            .click();
        await page.getByRole('menuitem', { name: 'Workspace' }).click();
        await expect(page).toHaveURL(/\/en\/dashboard$/u);
        await expect(page.getByText(OTHER_MEMBER.email)).toBeVisible();
        await expect(page.getByText(MEMBER.email)).toBeHidden();

        await page.locator('a[href="/en/edit"]').first().click();
        await page.getByRole('option', { name: title }).click();
        await typeInEditor(page, `\n${OTHER_SENTENCE}`);
        await expectOwnDraft(page);
        const save = saveIn(page);
        await save.press();
        expect((await save.answer).status()).toBe(200);
        const { versions } = await versionsOf(page, required(file));
        expect(versions[0]?.author).toBe(OTHER_MEMBER.name);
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
