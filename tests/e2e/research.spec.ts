import type { Page } from '@playwright/test';
import { LONG_RESEARCH_IDS } from '~tests/stubs/sampleBook';

import { readingLine } from '~/lib/scroll/readingLine';

import { SAMPLE_DOCUMENTS } from './sampleArchive';
import { expect, test, untilStill } from './support';

const [LARGEST] = LONG_RESEARCH_IDS;
const FIRST_HEADING = 'first-heading-drawn';
const MEASURED_LOADS = 3;
const DRAWING_BUDGET_MS = 1000;
const CITED_SECTIONS = [
    { line: 17, section: '۲. باران و زهکشی' },
    { line: 25, section: '۳. دوچرخه‌ای پر از گل' },
];

function documentTitle(page: Page) {
    return page
        .getByRole('region', { name: 'Document' })
        .getByRole('heading', { level: 2 })
        .first();
}

async function headingsNow(page: Page) {
    const { headings, marked, ...scroll } = await reader(page).evaluate(
        (box) => ({
            clientHeight: box.clientHeight,
            headings: [
                ...box.querySelectorAll(
                    ':scope [data-chunk] :is(h3, h4, h5, h6)',
                ),
            ].map((heading) => ({
                text: heading.textContent.trim(),
                top:
                    heading.getBoundingClientRect().top -
                    box.getBoundingClientRect().top,
            })),
            marked: document
                .querySelector(
                    'nav[aria-label="In this document"] [aria-current]',
                )
                ?.textContent.trim(),
            scrollHeight: box.scrollHeight,
            scrollTop: box.scrollTop,
        }),
    );
    const line = readingLine(scroll);
    const read = headings.findLast(({ top }) => top <= line) ?? headings[0];
    return { marked, read: read?.text };
}

async function markFirstHeading(page: Page): Promise<void> {
    await page.addInitScript((mark) => {
        const isShown = () =>
            document.querySelector(
                '[data-slot="research-scroll"] :is(h3, h4)',
            ) !== null;
        new MutationObserver((_, observer) => {
            if (!isShown()) return;
            observer.disconnect();
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    performance.mark(mark);
                });
            });
        }).observe(document, { childList: true, subtree: true });
    }, FIRST_HEADING);
}

async function msFromAnswerToHeading(page: Page): Promise<number> {
    const marks = () =>
        page.evaluate(
            (mark) => performance.getEntriesByName(mark).length,
            FIRST_HEADING,
        );
    await expect.poll(marks, { timeout: 30_000 }).toBe(1);
    return page.evaluate((mark) => {
        const [heading] = performance.getEntriesByName(mark);
        const answer = performance
            .getEntriesByType('resource')
            .find(({ name }) => name.includes('/api/research/document?'));
        if (!(answer instanceof PerformanceResourceTiming) || !heading) {
            throw new Error('The text did not come from the server.');
        }
        return heading.startTime - answer.responseEnd;
    }, FIRST_HEADING);
}

function reader(page: Page) {
    return page.locator('[data-slot="research-scroll"]');
}

test.describe('research browser', () => {
    test('narrows the list to one kind and opens a document', async ({
        page,
    }) => {
        await page.goto('/en/research');
        const archive = page.getByRole('region', { name: 'Research archive' });

        await expect(
            archive.getByText(`of ${String(SAMPLE_DOCUMENTS)}`),
        ).toBeVisible();
        await archive.getByLabel('Kind', { exact: true }).click();
        await page.getByRole('option', { name: 'Country studies' }).click();
        await archive.getByRole('link', { name: /هلند/u }).first().click();

        await expect(page).toHaveURL(/doc=countries\/netherlands/u);
        await expect(documentTitle(page)).toHaveText('هلند');
        await expect(
            page.getByRole('navigation', { name: 'In this document' }),
        ).toBeVisible();
        await expect(reader(page).locator('p').first()).toBeVisible();
    });

    test('draws the largest document within the budget and keeps far sections lazy', async ({
        page,
    }) => {
        await markFirstHeading(page);
        const durations: number[] = [];
        for (let load = 0; load < MEASURED_LOADS; load += 1) {
            await page.goto(`/en/research?doc=${LARGEST}`);
            durations.push(await msFromAnswerToHeading(page));
        }

        const duration = Math.min(...durations);
        test.info().annotations.push({
            description: durations
                .map((ms) => `${ms.toFixed(1)} ms`)
                .join(', '),
            type: `from the answer to the first heading of ${LARGEST}`,
        });

        expect(duration).toBeGreaterThan(0);
        expect(duration).toBeLessThan(DRAWING_BUDGET_MS);
        await expect(
            reader(page).locator('section[aria-busy="true"]').first(),
        ).toBeAttached();
    });

    test('searches every document and opens a hit at its line with the match marked', async ({
        page,
    }) => {
        await page.goto('/en/research');
        await page.getByRole('tab', { name: 'Search in the texts' }).click();
        const box = page.getByRole('combobox', {
            name: 'Search the research archive',
        });
        await box.fill('لاله');

        await expect(page.getByRole('option').first()).toBeVisible();
        await expect(
            page.getByText(/matches? in \d+ documents?/u),
        ).toBeVisible();
        await box.press('ArrowDown');
        await box.press('Enter');

        await expect(page).toHaveURL(/doc=[a-z]+\/[\da-z-]+&line=\d+&q=/u);
        await expect(reader(page).locator('mark').first()).toBeVisible();
        await expect(
            reader(page).locator('[data-opened]').first(),
        ).toBeInViewport();
    });

    test('keeps the search in the address so reload and back restore it', async ({
        page,
    }) => {
        await page.goto('/en/research');
        await page.getByRole('tab', { name: 'Search in the texts' }).click();
        const box = page.getByRole('combobox', {
            name: 'Search the research archive',
        });
        await box.fill('لاله');
        await page.getByRole('radio', { name: 'Whole word' }).click();

        await expect(page).toHaveURL(
            new RegExp(`q=${encodeURIComponent('لاله')}&mode=whole-word$`, 'u'),
        );

        await page.reload();

        await expect(box).toHaveValue('لاله');
        await expect(page.getByRole('option').first()).toBeVisible();

        await box.press('Enter');
        await expect(page).toHaveURL(/doc=[a-z]+\/[\da-z-]+&line=\d+&q=/u);
        await expect(documentTitle(page)).toBeVisible();

        await page.goBack();

        await expect(page).toHaveURL(
            new RegExp(
                String.raw`/research\?q=${encodeURIComponent('لاله')}&mode=whole-word$`,
                'u',
            ),
        );
        await expect(box).toHaveValue('لاله');
        await expect(page.getByRole('option').first()).toBeVisible();
    });

    test('follows a deep link to a heading', async ({ page }) => {
        await page.goto('/en/research?doc=countries/netherlands');
        const firstHeading = reader(page).locator('h3, h4').first();
        await expect(firstHeading).toBeVisible();
        const title = (await firstHeading.textContent()) ?? '';

        await page.goto(
            `/en/research?doc=countries/netherlands&heading=${encodeURIComponent(title.trim())}`,
        );

        await expect(reader(page).locator('[data-opened]').first()).toHaveText(
            title.trim(),
        );
    });

    test('copies a citation that names the section just clicked and links to it', async ({
        context,
        page,
    }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.goto('/en/research?doc=countries/netherlands');
        await expect(documentTitle(page)).toHaveText('هلند');
        const contents = page.getByRole('navigation', {
            name: 'In this document',
        });
        for (const { line, section } of CITED_SECTIONS) {
            await contents.getByRole('button', { name: section }).click();
            const address = `/en/research?doc=countries/netherlands&line=${String(line)}`;
            await expect(page).toHaveURL(address);

            await page.getByRole('button', { name: 'Copy citation' }).click();

            await expect(
                page.getByRole('button', { name: 'Copied' }),
            ).toBeVisible();
            expect(
                await page.evaluate(() =>
                    globalThis.navigator.clipboard.readText(),
                ),
            ).toBe(
                `“هلند”, section “${section}”, ${new URL(address, page.url()).href}`,
            );
            await expect(
                page.getByRole('button', { name: 'Copy citation' }),
            ).toBeVisible();
        }
    });

    test('keeps a deep link into the largest document in view while it settles', async ({
        page,
        request,
    }) => {
        const response = await request.get('/api/research/index');
        const index = (await response.json()) as {
            kinds: {
                documents: { id: string; parts: { start: number }[] }[];
            }[];
        };
        const parts =
            index.kinds
                .flatMap((group) => group.documents)
                .find((document) => document.id === LARGEST)?.parts ?? [];
        const middle = parts[Math.floor(parts.length / 2)]?.start ?? 1;

        await page.goto(`/en/research?doc=${LARGEST}&line=${String(middle)}`);
        const target = reader(page).locator('[data-opened]').first();
        await expect(target).toBeVisible({ timeout: 30_000 });
        await untilStill(reader(page));

        await expect(target).toBeInViewport();
    });

    test('reaches every heading of a long document from the keyboard', async ({
        page,
    }) => {
        await page.goto(`/en/research?doc=${LARGEST}`);
        const contents = page.getByRole('navigation', {
            name: 'In this document',
        });
        const headings = contents.getByRole('button');
        await expect(headings.first()).toBeVisible({ timeout: 30_000 });
        const total = Number(
            /\d[\d,]*/u
                .exec(
                    (await page
                        .getByText(/^In this document \(/u)
                        .textContent()) ?? '',
                )?.[0]
                ?.replaceAll(',', '') ?? '0',
        );

        await contents.locator('button[tabindex="0"]').focus();
        await page.keyboard.press('End');

        await expect(contents.locator('button:focus')).toHaveAttribute(
            'data-row',
            String(total - 1),
        );
        await page.keyboard.press('Home');
        await expect(contents.locator('button:focus')).toHaveAttribute(
            'data-row',
            '0',
        );
    });

    test('marks the heading that is read after every jump, without another scroll', async ({
        page,
    }) => {
        await page.goto(`/en/research?doc=${LARGEST}`);
        await expect(reader(page).locator('h3, h4').first()).toBeVisible({
            timeout: 30_000,
        });

        for (const part of [0.8, 0.3, 1, 0.55, 0]) {
            await reader(page).evaluate((box, share) => {
                box.scrollTop = share * (box.scrollHeight - box.clientHeight);
            }, part);
            await expect(async () => {
                const { marked, read } = await headingsNow(page);
                expect(marked).toBeDefined();
                expect(marked).toBe(read);
            }).toPass({ timeout: 10_000 });
        }
    });

    test('returns to the line that was read after the list beside it was searched', async ({
        page,
    }) => {
        await page.setViewportSize({ height: 900, width: 1600 });
        await page.goto(`/en/research?doc=${LARGEST}`);
        await expect(reader(page).locator('h3, h4').first()).toBeVisible({
            timeout: 30_000,
        });
        await reader(page).evaluate((box) => {
            box.scrollTop = 3000;
        });
        await expect
            .poll(() =>
                page.evaluate(() => JSON.stringify(globalThis.history.state)),
            )
            .toContain('"reader"');

        const archive = page.getByRole('region', { name: 'Research archive' });
        await archive
            .getByRole('textbox', { name: 'Search by title or code…' })
            .fill('هلند');
        await expect(page).toHaveURL(/documents-q=/u);
        await archive.getByRole('link', { name: /هلند/u }).first().click();
        await expect(documentTitle(page)).toHaveText('هلند');
        await page.goBack();

        await expect(page).toHaveURL(new RegExp(`doc=${LARGEST}`, 'u'));
        await expect
            .poll(() => reader(page).evaluate((box) => box.scrollTop), {
                timeout: 30_000,
            })
            .toBeGreaterThan(2000);
    });

    test('fits both Dutch tabs in their frame on the smallest phone', async ({
        page,
    }) => {
        await page.setViewportSize({ height: 700, width: 320 });
        await page.goto('/nl/onderzoek');
        const frame = await page.getByRole('tablist').boundingBox();
        for (const name of ['Documenten', 'Zoeken in de teksten']) {
            const tab = await page.getByRole('tab', { name }).boundingBox();
            expect(tab?.x).toBeGreaterThanOrEqual(frame?.x ?? Infinity);
            expect(
                (tab?.x ?? Infinity) + (tab?.width ?? 0),
            ).toBeLessThanOrEqual((frame?.x ?? 0) + (frame?.width ?? 0));
        }
    });

    test('asks for a document while the pointer rests on its link, and only then', async ({
        page,
    }) => {
        const asked: string[] = [];
        page.on('request', (request) => {
            if (request.url().includes('/api/research/document?')) {
                asked.push(request.url());
            }
        });
        await page.goto('/en/research');
        const link = page.locator('main a[href*="doc=countries/netherlands"]');
        await link.first().hover();
        await expect.poll(() => asked.length).toBe(1);

        await link.first().click();

        await expect(documentTitle(page)).toHaveText('هلند');
        expect(asked).toHaveLength(1);
    });

    test('opens archive links in a new tab without a referrer', async ({
        page,
    }) => {
        await page.goto('/en/research?doc=countries/japan');
        await expect(documentTitle(page)).toBeVisible();

        const link = reader(page).locator('a[href^="http"]').first();
        await link.scrollIntoViewIfNeeded();

        await expect(link).toHaveAttribute('rel', 'noreferrer noopener');
        await expect(link).toHaveAttribute('target', '_blank');
    });
});
