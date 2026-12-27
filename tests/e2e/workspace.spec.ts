import {
    answering,
    chooseLanguage,
    expect,
    holdCode,
    loadedAhead,
    test,
} from './support';

const VIEWPORT = { height: 900, width: 1440 };

test.use({ locale: 'en-US', viewport: VIEWPORT });

test('a dashboard page shows its shape before the server answers', async ({
    page,
}) => {
    const ahead = loadedAhead(page, '/en/research');
    await page.goto('/en/dashboard');
    const link = page.locator('a[href="/en/research"]').first();
    await expect(link).toBeVisible();
    await ahead;
    const answer = Promise.withResolvers<undefined>();
    await page.route(
        (url) => url.pathname === '/en/research',
        async (route) => {
            await answer.promise;
            await route.continue();
        },
    );

    await link.click();

    await expect(page.locator('main [aria-busy="true"]').first()).toBeVisible();
    await expect(page.locator('main .appear-late')).toHaveCSS('opacity', '1');
    await expect(page).toHaveURL(/\/en\/research$/u);
    answer.resolve(undefined);
    await expect(
        page.locator('main a[href*="doc=countries/japan"]').first(),
    ).toBeVisible();
});

for (const path of ['/en/book', '/en/dashboard', '/en/edit', '/en/search']) {
    test(`a long wait behind the shape of ${path} is told`, async ({
        page,
    }) => {
        const ahead = loadedAhead(page, path);
        await page.goto('/en/research');
        const link = page.locator(`a[href="${path}"]`).first();
        await expect(link).toBeVisible();
        await ahead;
        const answer = Promise.withResolvers<undefined>();
        await page.route(
            (url) => url.pathname === path,
            async (route) => {
                await answer.promise;
                await route.continue();
            },
        );

        await link.click();

        await expect(page.locator('main .appear-late')).toBeVisible();
        const told = page
            .getByRole('status')
            .filter({ hasText: 'The page is opening' });
        await expect(told).toHaveCount(1);
        await expect(
            page.locator('[aria-busy="true"] [role="status"]'),
        ).toHaveCount(0);
        answer.resolve(undefined);
        await expect(told).toHaveCount(0);
    });
}

test('of two early presses on what opens only the last one opens', async ({
    page,
}) => {
    await page.setViewportSize({ height: 844, width: 390 });
    const code = await holdCode(page);
    await page.goto('/en/dashboard', { waitUntil: 'commit' });
    await page
        .getByRole('button', { name: 'Show or hide the sidebar' })
        .click();
    await page.getByRole('button', { name: 'Search the book' }).click();

    code.resolve(undefined);

    await expect(
        page.getByRole('dialog', { name: 'Search the book' }),
    ).toBeVisible();
    await expect(page.locator('[data-mobile="true"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
});

for (const { button, code, field, key } of [
    {
        button: 'Search the book',
        code: 'see-all-results',
        field: 'Word or page number…',
        key: 'k',
    },
    {
        button: 'Outline',
        code: 'outline-results',
        field: 'Search chapters and sections…',
        key: 'j',
    },
]) {
    test(`the window of "${button}" opens after a press that is ahead of its code`, async ({
        page,
    }) => {
        const held = Promise.withResolvers<undefined>();
        await page.route(
            '**/_next/static/**/*.js',
            answering(async (route) => {
                const response = await route.fetch();
                const text = await response.text();
                if (text.includes(code)) await held.promise;
                await route.fulfill({ response });
            }),
        );
        await page.goto('/en/dashboard');
        await expect(page.locator('#chapters tbody tr').first()).toBeVisible();
        const waiting = page.locator('[role="dialog"][aria-busy="true"]');

        await page.keyboard.press(`ControlOrMeta+${key}`);
        await expect(waiting).toContainText('Loading');
        await page.keyboard.press(`ControlOrMeta+${key}`);
        await expect(waiting).toHaveCount(0);
        const opener = page.getByRole('button', { name: button }).first();
        await opener.click();
        await expect(waiting).toBeVisible();
        held.resolve(undefined);

        await expect(page.getByPlaceholder(field)).toBeFocused();
        await expect(waiting).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(opener).toBeFocused();
    });
}

test('a missing page of the dashboard says so inside the dashboard', async ({
    page,
}) => {
    await page.goto('/en/book/nowhere');

    await expect(
        page.getByRole('main').getByRole('heading', {
            level: 2,
            name: 'This page does not exist',
        }),
    ).toBeVisible();
    await expect(page.locator('[data-slot="sidebar-container"]')).toBeVisible();
});

for (const { address, tree } of [
    { address: '/research?doc=countries%2Fjapan', tree: '/fa/research' },
    { address: '/en/research?doc=countries%2Fjapan', tree: '/en/research' },
]) {
    test(`the router learns the search of ${address}`, async ({
        request,
        site,
    }) => {
        const response = await request.get(address, {
            headers: { RSC: '1' },
        });
        const { search } = new URL(address, site.address);
        const headers = response.headers();

        expect(headers['x-nextjs-rewritten-path'] ?? tree).toBe(tree);
        expect(
            `?${headers['x-nextjs-rewritten-query'] ?? search.slice(1)}`,
        ).toBe(search);
    });
}

test('a Persian link opens the document it names', async ({ page }) => {
    await page.goto('/dashboard');
    await page.evaluate(() => {
        Object.assign(globalThis, { isSamePage: true });
    });
    await page.locator('a[href="/research"]').first().click();
    await page.locator('a[href*="doc=countries/japan"]').first().click();

    await expect(page).toHaveURL(/doc=countries(?:%2F|\/)japan/u);
    await expect(
        page.getByRole('heading', { level: 2, name: 'ژاپن' }),
    ).toBeVisible();
    expect(await page.evaluate(() => 'isSamePage' in globalThis)).toBe(true);
});

test('the dashboard mirrors in Persian and keeps the page when the language changes', async ({
    page,
}) => {
    await page.goto('/book?page=3');
    const sidebar = page.locator('[data-slot="sidebar-container"]');
    await expect(sidebar).toBeVisible();
    const mirrored = await sidebar.boundingBox();
    const room = await page.evaluate(
        () => document.documentElement.getBoundingClientRect().right,
    );
    expect(mirrored && mirrored.x + mirrored.width).toBeCloseTo(room, 0);

    await chooseLanguage(page, 'English');

    await expect(page).toHaveURL(/\/en\/book\?page=3$/u);
    await expect(sidebar).toBeVisible();
    const straight = await sidebar.boundingBox();
    expect(straight?.x).toBeCloseTo(0, 0);
});

test('the pages of the PDF are named in the language of the page', async ({
    page,
}) => {
    for (const [path, name] of [
        ['/book?page=3', 'صفحه ۳'],
        ['/nl/boek?page=3', 'Pagina 3'],
    ] as const) {
        await page.goto(path);
        await expect(
            page.getByRole('region', { exact: true, name }),
        ).toBeVisible();
    }
});

test('no private page scrolls sideways on a phone', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    for (const path of [
        '/dashboard',
        '/en/search',
        '/en/research',
        '/nl/overzicht',
        '/nl/boek',
        '/nl/bewerken',
        '/nl/onderzoek',
        '/nl/zoeken',
    ]) {
        await page.goto(path);
        const overflow = await page.evaluate(
            () =>
                globalThis.document.documentElement.scrollWidth -
                globalThis.innerWidth,
        );
        expect(overflow, path).toBeLessThanOrEqual(0);
    }
});
