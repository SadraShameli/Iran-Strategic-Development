import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';

import { repositoryRoot } from './isolation';
import { logIn } from './sampleSite';
import { answering, editHref, expect, test, VISITOR } from './support';

const REFUSED = 'Refused by the policy:';

test.use({ storageState: VISITOR });

for (const { address, home } of [
    { address: '/%E0%A4%A', home: '/' },
    { address: '/en/%E0%A4%A', home: '/en' },
    { address: '/nl/old%zz.html', home: '/nl' },
]) {
    test(`the site itself answers the broken address ${address}`, async ({
        page,
    }) => {
        const response = await page.goto(address);

        expect(response?.status()).toBe(404);
        expect(new URL(page.url()).pathname).toBe(address);
        await expect(
            page.getByRole('main').getByRole('link').first(),
        ).toHaveAttribute('href', home);
    });
}

test('the public pages name the address of the site', async ({
    page,
    site,
}) => {
    await page.goto('/en/contact');

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `${site.address}/en/contact`,
    );
    await page.goto('/en');
    await expect(page.getByRole('main').locator('#plan')).toBeVisible();
});

test('the script policy of the server blocks nothing the site needs', async ({
    page,
    site,
}) => {
    const compose = await readFile(
        path.join(repositoryRoot, 'docker-compose.production.yml'),
        'utf8',
    );
    const policy = /contentSecurityPolicy=(?<policy>.+)/u.exec(compose)?.groups
        ?.policy;
    expect(policy).toContain('script-src ');
    const refused: string[] = [];
    page.on('console', (message) => {
        if (message.text().startsWith(REFUSED)) refused.push(message.text());
    });
    await page.addInitScript((prefix) => {
        document.addEventListener(
            'securitypolicyviolation',
            ({ blockedURI, violatedDirective }) => {
                console.error(`${prefix} ${violatedDirective} ${blockedURI}`);
            },
        );
    }, REFUSED);
    await page.route(
        (url) => url.origin === site.address,
        answering(async (route) => {
            const response = await route.fetch({ maxRedirects: 0 });
            await route.fulfill({
                headers: {
                    ...response.headers(),
                    'content-security-policy': policy ?? '',
                },
                response,
            });
        }),
    );

    await page.goto('/en');
    await expect(page.locator('canvas[data-ready]')).toBeAttached({
        timeout: 30_000,
    });
    await page.goto('/en/contact');
    await page.locator('main form button[type="submit"]').click();
    await expect(page.locator('main [aria-invalid="true"]')).toHaveCount(3);
    await page.goto('/en/login');
    await logIn(page);
    await expect(page).toHaveURL(/\/en\/dashboard$/u);
    await page.goto('/en/book');
    await expect(
        page.getByTestId('book-viewer').locator('.page canvas').first(),
    ).toBeVisible({ timeout: 45_000 });
    await page.goto(editHref(MANIFEST_FILE));
    await expect(page.locator('.cm-content')).toBeVisible();

    expect(refused).toEqual([]);
});

test('only the Persian pages ask for the Persian letters ahead, and keep them', async ({
    page,
}) => {
    const ahead = page.locator('link[rel="preload"][as="font"]');
    await page.goto('/en');
    await expect(ahead).toHaveCount(0);

    await page.goto('/');
    await expect(ahead).toHaveCount(2);
    const font = await page.request.get(
        (await ahead.first().getAttribute('href')) ?? '',
    );

    expect(font.status()).toBe(200);
    expect(font.headers()['cache-control']).toContain('immutable');
});

test('no browser keeps a part of a public page over an update', async ({
    page,
}) => {
    const part = page.waitForResponse(
        (response) =>
            response.status() === 200 &&
            new URL(response.url()).pathname === '/en/contact' &&
            'next-router-segment-prefetch' in response.request().headers(),
    );
    await page.goto('/en');

    expect((await part).headers()['cache-control']).toBe(
        'public, max-age=0, must-revalidate',
    );
});

for (const { address, text, type } of [
    { address: '/robots.txt', text: 'Disallow: /nl/boek', type: 'text/plain' },
    { address: '/sitemap.xml', text: '/nl/contact</loc>', type: 'xml' },
]) {
    test(`search engines get ${address} and not a page of the site`, async ({
        request,
    }) => {
        const answer = await request.get(address);

        expect(answer.status()).toBe(200);
        expect(answer.headers()['content-type']).toContain(type);
        expect(await answer.text()).toContain(text);
    });
}

test('an address that does not exist answers with 404', async ({ page }) => {
    const response = await page.goto('/en/nowhere');

    expect(response?.status()).toBe(404);
});

for (const address of ['/nl/book', '/nl/login']) {
    test(`the address ${address} of two languages does not exist`, async ({
        page,
    }) => {
        const response = await page.goto(address);

        expect(response?.status()).toBe(404);
        expect(new URL(page.url()).pathname).toBe(address);
    });
}

test('the drawing of the front page is there again after a visit elsewhere', async ({
    page,
    problems,
}) => {
    await page.goto('/en');
    const drawing = page.locator('canvas.front-canvas[data-ready]');
    await expect(drawing).toBeAttached();
    await page.locator('header a[href="/en/contact"]').click();
    await expect(page).toHaveURL(/\/en\/contact$/u);

    await page.goBack();

    await expect(drawing).toBeVisible();
    expect(problems).toEqual([]);
});
