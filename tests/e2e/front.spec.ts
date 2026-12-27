import type { Locator, Page } from '@playwright/test';

import { MEMBER } from './sampleSite';
import { expect, holdCode, test, VISITOR } from './support';

const LIGHT = 230;
const DARK = 40;
const CONTACT_API = '**/api/contact';

test.use({ storageState: VISITOR, viewport: { height: 900, width: 1440 } });

async function backdropBrightness(page: Page): Promise<null | number> {
    return page.locator('canvas.front-canvas').evaluate(
        (canvas: HTMLCanvasElement) =>
            new Promise<null | number>((resolve) => {
                requestAnimationFrame(() => {
                    const copy = document.createElement('canvas');
                    copy.width = 1;
                    copy.height = 1;
                    const context = copy.getContext('2d');
                    context?.drawImage(canvas, 0, 0, 24, 24, 0, 0, 1, 1);
                    const pixel = context?.getImageData(0, 0, 1, 1).data;
                    const [red = 0, green = 0, blue = 0, alpha = 0] =
                        pixel ?? [];
                    resolve(alpha === 255 ? (red + green + blue) / 3 : null);
                });
            }),
    );
}

async function chooseTheme(page: Page, name: string): Promise<void> {
    await page.getByRole('menuitemradio', { name }).click();
}

function wayOf(field: Locator): Promise<string> {
    return field.evaluate((element) => {
        const { direction, unicodeBidi } = getComputedStyle(element);
        return `${direction} ${unicodeBidi}`;
    });
}

function contactField(page: Page, name: string): Locator {
    return page.getByRole('main').getByRole('textbox', { exact: true, name });
}

async function writeMessage(page: Page): Promise<void> {
    await contactField(page, 'Name').fill('Reader');
    await contactField(page, 'Email').fill('reader@example.org');
    await contactField(page, 'Message').fill('A question about the garden.');
    await page.getByRole('button', { name: 'Send message' }).click();
}

test('one account menu in the header holds the login, language, theme and contact', async ({
    page,
    problems,
}) => {
    await page.goto('/en');
    const header = page.getByRole('banner');
    await expect(header.getByRole('button')).toHaveCount(1);
    await header.getByRole('button', { name: 'Account and settings' }).click();

    const menu = page.getByRole('menu', { name: 'Account and settings' });
    await expect(
        menu.getByRole('menuitem', { name: 'Log in' }),
    ).toHaveAttribute('href', '/en/login');
    await expect(menu.getByRole('menuitem', { name: 'Language' })).toHaveText(
        /English/u,
    );
    await expect(menu.getByRole('menuitem', { name: 'Theme' })).toBeVisible();
    await expect(
        menu.getByRole('menuitem', { name: 'Contact' }),
    ).toHaveAttribute('href', '/en/contact');
    await expect(
        menu.getByRole('menuitem', { name: /^Instagram/u }),
    ).toHaveAttribute('rel', 'noopener noreferrer');
    expect(problems).toEqual([]);
});

test('the navigation follows the reading and marks a milestone per section', async ({
    page,
}) => {
    await page.goto('/en');
    const sections = page.getByRole('navigation', {
        name: 'Sections of the website',
    });
    const links = sections.getByRole('link');
    await expect(links).toHaveCount(5);
    await expect(sections.locator('[data-story="milestone"]')).toHaveCount(5);
    await expect(sections.locator('[aria-current="true"]')).toHaveCount(0);

    await sections.getByRole('link', { name: 'Plan' }).click();

    await expect(page).toHaveURL(/#plan$/u);
    await expect(sections.getByRole('link', { name: 'Plan' })).toHaveAttribute(
        'aria-current',
        'true',
    );
    await expect(sections.locator('[aria-current="true"]')).toHaveCount(1);
});

for (const path of ['/en', '/en/login']) {
    test(`switching light and dark on ${path} repaints the canvas without a reload`, async ({
        page,
    }) => {
        await page.emulateMedia({ colorScheme: 'light' });
        await page.goto(path);
        await expect(page.locator('canvas[data-ready]')).toBeAttached({
            timeout: 30_000,
        });
        await page.evaluate(() => {
            Reflect.set(globalThis, '__sameDocument', true);
        });
        await expect
            .poll(() => backdropBrightness(page))
            .toBeGreaterThan(LIGHT);

        await page
            .getByRole('button', { name: 'Account and settings' })
            .click();
        await page.getByRole('menuitem', { name: 'Theme' }).click();
        await chooseTheme(page, 'Dark');
        await expect(page.locator('html')).toHaveClass(/dark/u);
        await expect.poll(() => backdropBrightness(page)).toBeLessThan(DARK);
        await chooseTheme(page, 'Light');

        await expect(page.locator('html')).not.toHaveClass(/dark/u);
        await expect
            .poll(() => backdropBrightness(page))
            .toBeGreaterThan(LIGHT);
        expect(
            await page.evaluate(
                () => Reflect.get(globalThis, '__sameDocument') === true,
            ),
        ).toBe(true);
    });
}

test('the canvas follows the system when it changes under the system theme', async ({
    page,
}) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/en');
    await expect(page.locator('canvas[data-ready]')).toBeAttached({
        timeout: 30_000,
    });
    await expect.poll(() => backdropBrightness(page)).toBeLessThan(DARK);

    await page.emulateMedia({ colorScheme: 'light' });

    await expect.poll(() => backdropBrightness(page)).toBeGreaterThan(LIGHT);
});

test('a press before the page has its code opens the menu once it has', async ({
    page,
}) => {
    const code = await holdCode(page);
    await page.goto('/en', { waitUntil: 'commit' });
    const opener = page.getByRole('button', { name: 'Account and settings' });
    await opener.click();
    await expect(page.getByRole('menu')).toBeHidden();

    code.resolve(undefined);

    await expect(
        page.getByRole('menu', { name: 'Account and settings' }),
    ).toBeVisible();
});

test('an early press opens its menu in sight, wherever the page is by then', async ({
    page,
}) => {
    const code = await holdCode(page);
    await page.goto('/en/contact', { waitUntil: 'commit' });
    await page
        .getByRole('contentinfo')
        .getByRole('button', { name: /^Language/u })
        .click();
    await page.evaluate(() => {
        globalThis.scrollTo({ behavior: 'instant', top: 0 });
    });

    code.resolve(undefined);

    const choice = page.getByRole('menuitemradio', { name: 'Nederlands' });
    await expect(choice).toBeInViewport({ ratio: 1 });
});

test('the login page of a narrow window draws only once there is room for it', async ({
    page,
}) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await page.goto('/en/login');
    const canvas = page.locator('canvas.front-canvas');
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeEditable();
    await page.waitForLoadState('networkidle');
    await expect(canvas).not.toHaveAttribute('data-ready');

    await page.setViewportSize({ height: 900, width: 1440 });

    await expect(canvas).toHaveAttribute('data-ready', '', { timeout: 30_000 });
});

for (const [name, viewport] of [
    ['a desktop', { height: 900, width: 1440 }],
    ['a phone', { height: 844, width: 390 }],
] as const) {
    test(`the room kept for the plan is about as high as the plan on ${name}`, async ({
        page,
    }) => {
        await page.setViewportSize(viewport);
        await page.goto('/en');
        const plan = page.locator('#plan:has([data-story="plan"])');
        await expect(plan).toBeAttached();

        const [kept, needed] = await plan.evaluate((section) => {
            const room = document.createElement('section');
            room.className = 'front-plan-room';
            section.after(room);
            const heights = [room, section].map(
                (element) => element.getBoundingClientRect().height,
            );
            room.remove();
            return heights;
        });

        expect((kept ?? 0) / (needed ?? 1)).toBeGreaterThan(0.75);
        expect((kept ?? 0) / (needed ?? 1)).toBeLessThan(1.25);
    });
}

test('the front page counts the plan of the book in the database', async ({
    book,
    page,
}) => {
    await page.goto('/en');
    const written = book.chapters.filter(({ planned }) => !planned);
    const numbers = page.locator('[data-slot="card"]');

    await expect(numbers.filter({ hasText: 'Chapters written' })).toContainText(
        String(written.length),
    );
    await expect(
        numbers.filter({ hasText: 'Chapters in the whole book' }),
    ).toContainText(String(book.chapters.length));
    await expect(numbers.filter({ hasText: 'Country studies' })).toContainText(
        '2',
    );
    await expect(page.locator('[data-slot="accordion-item"]')).toHaveCount(
        book.parts.length,
    );
});

test.describe('the ten countries on a phone', () => {
    test.use({
        hasTouch: true,
        isMobile: true,
        viewport: { height: 844, width: 390 },
    });

    test('are one tap apart, with room for a finger', async ({ page }) => {
        await page.goto('/en#lands');
        const lands = page.locator('[data-story="lands"]');
        const shown = lands.locator('.front-country[data-place="here"] h3');
        await expect(shown).toHaveText('Finland');
        for (const name of ['Previous country', 'Next country']) {
            const box = await lands
                .getByRole('button', { exact: true, name })
                .boundingBox();
            expect(box?.width, name).toBeGreaterThanOrEqual(44);
            expect(box?.height, name).toBeGreaterThanOrEqual(44);
        }

        await lands.getByRole('button', { name: 'Next country' }).click();

        await expect(shown).toHaveText('Netherlands');
        await expect(
            lands.getByRole('button', { exact: true, name: 'Netherlands' }),
        ).toHaveCount(0);
    });
});

test.describe('the contact page', () => {
    test('is one click from the header, which marks it as the current page', async ({
        page,
        problems,
    }) => {
        await page.goto('/en');
        const icon = page
            .getByRole('banner')
            .getByRole('link', { name: 'Contact' });
        await icon.click();

        await expect(page).toHaveURL(/\/en\/contact$/u);
        await expect(icon).toHaveAttribute('aria-current', 'page');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            'Get in touch',
        );
        expect(problems).toEqual([]);
    });

    test('lets a text on the Persian page run the way of its first letter', async ({
        page,
    }) => {
        await page.goto('/contact');
        for (const field of [
            page.locator('main input[name="name"]'),
            page.locator('main textarea[name="message"]'),
        ]) {
            for (const [text, way] of [
                ['', 'rtl normal'],
                ['۱. ', 'rtl normal'],
                ['Hello there.', 'ltr plaintext'],
                ['سلام.', 'rtl normal'],
            ] as const) {
                await field.fill(text);
                await expect.poll(() => wayOf(field)).toBe(way);
            }
        }
    });

    test('lets a text brought along from another language run its own way', async ({
        page,
    }) => {
        await page.goto('/contact');
        await page.evaluate(() => {
            sessionStorage.setItem(
                'kept-page',
                JSON.stringify({
                    pathname: '/contact',
                    place: null,
                    texts: { email: '', message: 'Een vraag.', name: '' },
                }),
            );
        });
        await page.reload();

        const message = page.locator('main textarea[name="message"]');
        await expect(message).toHaveValue('Een vraag.');
        await expect.poll(() => wayOf(message)).toBe('ltr plaintext');
    });

    test('names every wrong field and clears each one as it is corrected', async ({
        page,
    }) => {
        await page.goto('/en/contact');
        await contactField(page, 'Email').fill('reader');
        await page.getByRole('button', { name: 'Send message' }).click();

        await expect(contactField(page, 'Name')).toBeFocused();
        for (const name of ['Name', 'Email', 'Message']) {
            await expect(contactField(page, name)).toHaveAttribute(
                'aria-invalid',
                'true',
            );
        }
        await expect(
            page.getByText('Enter a valid email address'),
        ).toBeVisible();

        await contactField(page, 'Name').fill('Reader');
        await expect(contactField(page, 'Name')).not.toHaveAttribute(
            'aria-invalid',
            'true',
        );
        await expect(contactField(page, 'Email')).toHaveAttribute(
            'aria-invalid',
            'true',
        );
    });

    test('says that sending is not set up and keeps the text', async ({
        page,
    }) => {
        await page.goto('/en/contact');
        const answer = page.waitForResponse(CONTACT_API);
        await writeMessage(page);
        const response = await answer;

        expect(response.status()).toBe(503);
        await expect(
            page.getByText('The form cannot send messages right now.'),
        ).toBeVisible();
        await expect(contactField(page, 'Message')).toHaveValue(
            'A question about the garden.',
        );
    });

    for (const { status, text } of [
        { status: 429, text: 'Too many messages have been sent.' },
        { status: 500, text: 'Your message was not sent.' },
    ]) {
        test(`explains an answer with status ${String(status)}`, async ({
            page,
        }) => {
            await page.route(CONTACT_API, (route) =>
                route.fulfill({ json: { error: 'refused' }, status }),
            );
            await page.goto('/en/contact');
            await writeMessage(page);

            await expect(page.getByText(text)).toBeVisible();
        });
    }

    test('thanks the sender and offers another message', async ({ page }) => {
        const sent: unknown[] = [];
        await page.route(CONTACT_API, async (route) => {
            sent.push(route.request().postDataJSON());
            await route.fulfill({ json: { received: true } });
        });
        await page.goto('/en/contact');
        await writeMessage(page);

        const heading = page.getByRole('heading', {
            name: 'Your message was received',
        });
        await expect(heading).toBeFocused();
        await expect(page.getByText(/reader@example\.org/u)).toBeVisible();
        expect(sent).toEqual([
            {
                email: 'reader@example.org',
                id: expect.any(String),
                message: 'A question about the garden.',
                name: 'Reader',
                website: '',
            },
        ]);
        await page
            .getByRole('button', { name: 'Write another message' })
            .click();
        await expect(contactField(page, 'Message')).toHaveValue('');
    });
});

test.describe('the login', () => {
    test('asks for both fields and refuses a wrong password', async ({
        page,
    }) => {
        await page.goto('/en/login');
        const submit = page.getByRole('button', { name: 'Open the workspace' });
        await submit.click();
        await expect(page.getByText('Enter your email address.')).toBeVisible();
        await expect(page.getByText('Enter your password.')).toBeVisible();

        await page.getByLabel('Email').fill(MEMBER.email);
        await page
            .getByLabel('Password', { exact: true })
            .fill('not the password');
        await submit.click();
        await expect(
            page.getByText('The email or password is not correct.'),
        ).toBeVisible();
        await expect(page).toHaveURL(/\/en\/login$/u);
    });

    test('opens the workspace, and the account menu then offers the way out', async ({
        page,
    }) => {
        await page.goto('/en/login');
        await page.getByLabel('Email').fill(MEMBER.email);
        await page
            .getByLabel('Password', { exact: true })
            .fill(MEMBER.password);
        await page.getByRole('button', { name: 'Open the workspace' }).click();
        await expect(page).toHaveURL(/\/en\/dashboard$/u);

        await page.goto('/en');
        await page
            .getByRole('button', { name: 'Account and settings' })
            .click();
        await expect(
            page.getByRole('menuitem', { name: 'Workspace' }),
        ).toHaveAttribute('href', '/en/dashboard');
        await page.getByRole('menuitem', { name: 'Log out' }).click();

        await expect
            .poll(async () => {
                const cookies = await page.context().cookies();
                return cookies.filter(({ name }) =>
                    name.endsWith('session_token'),
                );
            })
            .toEqual([]);
    });
});
