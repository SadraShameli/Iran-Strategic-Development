import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DashboardAccount } from '~/components/access/dashboardAccount';

import { ViewerProvider } from '~/components/book/ViewerProvider';
import { AppSidebar } from '~/components/dashboard/AppSidebar';
import { SiteHeader } from '~/components/dashboard/SiteHeader';
import {
    SearchButton,
    SearchPaletteProvider,
} from '~/components/search/SearchPalette';
import { SidebarProvider } from '~/components/ui/sidebar';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    roleNamed,
    textOf,
} from '../dom';
import { failedSnapshot, sampleSnapshot } from '../fixtures';
import { seededSnapshotClient, WithSnapshot } from '../seededSnapshot';

const address = vi.hoisted(() => ({ pathname: '/dashboard', search: '' }));

vi.mock('next/navigation', () => ({
    usePathname: () => address.pathname,
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(address.search),
}));

const MEMBER: DashboardAccount = {
    member: { email: 'mina@example.org', name: 'مینا باغبان' },
};

interface Shell {
    readonly account?: DashboardAccount;
    readonly isOpen?: boolean;
    readonly locale?: Locale;
    readonly snapshot?: ReturnType<typeof sampleSnapshot>;
}

function accountButton(view: Mounted): HTMLElement | null {
    return view.container.querySelector(
        ':scope [data-sidebar="footer"] button',
    );
}

function badge(view: Mounted): HTMLElement | null {
    return view.container.querySelector(':scope header a[data-tone]');
}

function crumbs(view: Mounted): string[] {
    return [
        ...view.container.querySelectorAll(
            ':scope header [data-slot="breadcrumb-item"]',
        ),
    ].map((item) => textOf(item));
}

async function render({
    account = MEMBER,
    isOpen = true,
    locale = Locale.English,
    snapshot = sampleSnapshot(),
}: Shell = {}): Promise<Mounted> {
    const client = await seededSnapshotClient(snapshot);
    return mount(
        <WithSnapshot client={client}>
            <ViewerProvider>
                <SearchPaletteProvider>
                    <SidebarProvider defaultOpen={isOpen}>
                        <AppSidebar account={account} />
                        <SiteHeader actions={<SearchButton />} />
                    </SidebarProvider>
                </SearchPaletteProvider>
            </ViewerProvider>
        </WithSnapshot>,
        locale,
    );
}

function sidebar(view: Mounted): HTMLElement | null {
    return view.container.querySelector(
        ':scope [data-slot="sidebar"][data-state]',
    );
}

describe('the dashboard shell', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        address.pathname = '/dashboard';
        address.search = '';
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    it.each([
        [
            Locale.English,
            'Overview',
            ['Toggle Sidebar', 'Back', 'Forward', 'Search the book'],
        ],
        [
            Locale.Persian,
            'نمای کلی',
            ['باز و بسته کردن نوار کناری', 'بازگشت', 'جلو', 'جست‌وجو در کتاب'],
        ],
    ])(
        'titles the page and names every button in %s',
        async (locale, title, names) => {
            view = await render({ locale });

            expect(textOf(view.container.querySelector('h1'))).toBe(title);
            expect(
                [
                    ...view.container.querySelectorAll(':scope header button'),
                ].map((button) => button.getAttribute('aria-label')),
            ).toEqual(names);
        },
    );

    it.each([Locale.English, Locale.Persian])(
        'links the name of the site to the overview in %s',
        async (locale) => {
            const site = textIn(locale, 'common.site');
            view = await render({ locale });
            const brand = view.container.querySelector(
                `:scope [data-sidebar="header"] a[aria-label="${CSS.escape(site('name'))}"]`,
            );

            expect(brand?.getAttribute('href')).toBe('/dashboard');
            expect(textOf(brand)).toContain(site('nameLead'));
            expect(textOf(brand)).toContain(site('nameRest'));
        },
    );

    it('says that the book is up to date', async () => {
        view = await render();

        expect(badge(view)?.getAttribute('aria-label')).toMatch(
            /^Updated .+\. The PDF has 60 pages\.$/u,
        );
        expect(badge(view)?.getAttribute('href')).toBe('/dashboard');
    });

    it('leads from a failed update to its reasons', async () => {
        view = await render({
            locale: Locale.Persian,
            snapshot: failedSnapshot(),
        });

        expect(badge(view)?.getAttribute('aria-label')).toBe(
            'PDF به‌روز نشد. ۱ خطا و ۱ هشدار. آخرین نسخه سالم نشان داده می‌شود.',
        );
        expect(badge(view)?.getAttribute('href')).toBe('/dashboard#build');
    });

    it('marks the current page in the Persian navigation', async () => {
        view = await render({ locale: Locale.Persian });
        const current = view.container.querySelectorAll(
            ':scope [data-sidebar="content"] [aria-current="page"]',
        );

        expect([...current].map((link) => textOf(link))).toEqual(['نمای کلی']);
    });

    it('names the chapter being edited, and a file outside the book by its path', async () => {
        address.pathname = '/edit';
        address.search = 'file=content/book/part-2/vision.md';
        view = await render();
        expect(crumbs(view)).toEqual(['Editor', 'فصل ششم: پشت‌بام سبز شهر']);
        view.unmount();

        address.search = 'file=content/book/loose.md';
        view = await render();
        expect(crumbs(view)).toEqual(['Editor', 'loose.md']);
    });

    describe('the account row', () => {
        it('shows who is logged in and opens the menu of the account', async () => {
            view = await render({ locale: Locale.Persian });
            const button = accountButton(view);

            expect(textOf(button)).toContain('مینا باغبان');
            expect(textOf(button)).toContain('mina@example.org');
            expect(textOf(button)).toContain('حساب و تنظیمات');
            press(button, 'Enter');
            expect(roleNamed('menuitem', 'وب‌سایت عمومی')).not.toBeNull();
            expect(roleNamed('menuitem', 'خروج')).not.toBeNull();
        });

        it('shows an account without a name by its email, once', async () => {
            view = await render({
                account: { member: { email: 'mina@example.org', name: ' ' } },
            });

            expect(
                textOf(accountButton(view)).split('mina@example.org'),
            ).toHaveLength(2);
        });

        it('names the menu when nobody has to log in', async () => {
            view = await render({ account: { member: null } });

            expect(textOf(accountButton(view))).toBe('Account and settings');
        });
    });

    describe('the icon rail', () => {
        it('keeps a name on everything that shrinks to an icon', async () => {
            view = await render({ isOpen: false });

            expect(sidebar(view)?.dataset.collapsible).toBe('icon');
            expect(
                view.container.querySelector(
                    ':scope [data-sidebar="header"] button[aria-label="Search the book"]',
                ),
            ).not.toBeNull();
            const overview = view.container.querySelector<HTMLElement>(
                ':scope [data-sidebar="content"] [aria-current="page"]',
            );
            focus(overview);
            const tooltip = document.body.querySelector<HTMLElement>(
                '[data-slot="tooltip-content"]',
            );
            expect(textOf(tooltip)).toContain('Overview');
            expect(tooltip?.hidden).toBe(false);
        });

        it('opens again with the button in the header', async () => {
            view = await render({ isOpen: false });

            click(
                view.container.querySelector(
                    ':scope [aria-label="Toggle Sidebar"]',
                ),
            );

            expect(sidebar(view)?.dataset.state).toBe('expanded');
            expect(sidebar(view)?.dataset.collapsible).toBe('');
        });
    });
});
