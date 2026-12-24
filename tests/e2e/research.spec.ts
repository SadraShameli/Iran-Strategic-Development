import type { Page } from '@playwright/test';

import { LONG_RESEARCH_IDS } from '../stubs/sampleBook';
import { SAMPLE_DOCUMENTS } from './sampleArchive';
import { expect, test } from './support';

const [LARGEST] = LONG_RESEARCH_IDS;
const FIRST_RENDER = 'research:first-render';
const RENDER_BUDGET_MS = 1000;

function documentTitle(page: Page) {
    return page
        .getByRole('region', { name: 'Document' })
        .getByRole('heading', { level: 2 })
        .first();
}

async function firstRenderMs(page: Page): Promise<number> {
    await expect
        .poll(() =>
            page.evaluate(
                (name) => globalThis.performance.getEntriesByName(name).length,
                FIRST_RENDER,
            ),
        )
        .toBeGreaterThan(0);
    return page.evaluate(
        (name) =>
            globalThis.performance.getEntriesByName(name).at(-1)?.duration ??
            -1,
        FIRST_RENDER,
    );
}

function reader(page: Page) {
    return page.locator('[data-slot="research-scroll"]');
}

test.describe('research browser', () => {
    test('browses the archive by kind and opens a document', async ({
        page,
    }) => {
        await page.goto('/en/research');
        const archive = page.getByRole('complementary', {
            name: 'Research archive',
        });

        await expect(
            archive.getByText(
                `${String(SAMPLE_DOCUMENTS)} documents in 8 kinds`,
            ),
        ).toBeVisible();
        await archive
            .getByRole('button', { name: /^Country studies/u })
            .click();
        await archive.getByRole('link', { name: /هلند/u }).first().click();

        await expect(page).toHaveURL(/doc=countries\/netherlands/u);
        await expect(documentTitle(page)).toHaveText('هلند');
        await expect(
            page.getByRole('navigation', { name: 'Contents' }),
        ).toBeVisible();
        await expect(reader(page).locator('p').first()).toBeVisible();
    });

    test('renders the largest document within the budget and keeps far sections lazy', async ({
        page,
    }) => {
        await page.goto(`/en/research?doc=${LARGEST}`);
        await expect(reader(page).locator('h3, h4').first()).toBeVisible({
            timeout: 30_000,
        });

        const duration = await firstRenderMs(page);
        test.info().annotations.push({
            description: `${duration.toFixed(1)} ms`,
            type: `first render of ${LARGEST}`,
        });

        expect(duration).toBeGreaterThan(0);
        expect(duration).toBeLessThan(RENDER_BUDGET_MS);
        await expect(
            reader(page).locator('section[aria-busy="true"]').first(),
        ).toBeAttached();
    });

    test('searches every document and opens a hit at its line with the match marked', async ({
        page,
    }) => {
        await page.goto('/en/research');
        await page.getByRole('tab', { name: 'Search' }).click();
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
            reader(page).locator('[class*="ring-2"]').first(),
        ).toBeInViewport();
    });

    test('keeps the search in the address so reload and back restore it', async ({
        page,
    }) => {
        await page.goto('/en/research');
        await page.getByRole('tab', { name: 'Search' }).click();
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

        await expect(
            reader(page).locator('[class*="ring-2"]').first(),
        ).toHaveText(title.trim());
    });

    test('copies a citation of the file, line and section', async ({
        context,
        page,
    }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.goto('/en/research?doc=countries/netherlands');
        await expect(documentTitle(page)).toHaveText('هلند');
        await page
            .getByRole('navigation', { name: 'Contents' })
            .getByRole('button')
            .nth(2)
            .click();
        await expect(page).toHaveURL(/doc=countries\/netherlands&line=\d+/u);

        await page.getByRole('button', { name: 'Copy citation' }).click();

        await expect(page.getByText('Citation copied')).toBeVisible();
        expect(
            await page.evaluate(() =>
                globalThis.navigator.clipboard.readText(),
            ),
        ).toMatch(
            /^`content\/research\/countries\/netherlands\.md:\d+`, section «.+»$/u,
        );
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
        const target = reader(page).locator('[class*="ring-2"]').first();
        await expect(target).toBeVisible({ timeout: 30_000 });
        await page.waitForTimeout(1000);

        await expect(target).toBeInViewport();
    });

    test('reaches every heading of a long document from the keyboard', async ({
        page,
    }) => {
        await page.goto(`/en/research?doc=${LARGEST}`);
        const contents = page.getByRole('navigation', { name: 'Contents' });
        const headings = contents.getByRole('button');
        await expect(headings.first()).toBeVisible({ timeout: 30_000 });
        const total = Number(
            /\d[\d,]*/u
                .exec((await contents.textContent()) ?? '')?.[0]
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
