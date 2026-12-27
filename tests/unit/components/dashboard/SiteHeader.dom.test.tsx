import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    roleNamed,
    textOf,
} from '~tests/unit/components/dom';
import {
    failedSnapshot,
    sampleSnapshot,
} from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import type { DashboardAccount } from '~/components/access/dashboardAccount';
import { ViewerProvider } from '~/components/book/ViewerProvider';
import { AppSidebar } from '~/components/dashboard/AppSidebar';
import {
    OpenDocumentProvider,
    usePublishOpenDocument,
} from '~/components/dashboard/OpenDocument';
import { SiteHeader } from '~/components/dashboard/SiteHeader';
import {
    EditingProvider,
    useEditing,
} from '~/components/editor/EditingProvider';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import {
    SearchButton,
    SearchPaletteProvider,
} from '~/components/search/SearchPalette';
import { SidebarProvider } from '~/components/ui/sidebar';
import { isolated, leftToRight } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { tabTitle } from '~/lib/site/tabTitle';

const address = vi.hoisted(() => ({ pathname: '/dashboard', search: '' }));

vi.mock('next/navigation', () => ({
    usePathname: () => address.pathname,
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(address.search),
}));

const MEMBER: DashboardAccount = {
    member: { email: 'mina@example.org', id: 'mina', name: 'مینا باغبان' },
};

interface Shell {
    readonly account?: DashboardAccount;
    readonly document?: string;
    readonly isOpen?: boolean;
    readonly locale?: Locale;
    readonly openedTitle?: string;
    readonly snapshot?: ReturnType<typeof sampleSnapshot>;
}

function accountButton(view: Mounted): HTMLElement | null {
    return view.container.querySelector(
        ':scope [data-sidebar="footer"] button',
    );
}

function badge(view: Mounted): HTMLElement | null {
    return view.container.querySelector(':scope header button[data-tone]');
}

function crumbs(view: Mounted): string[] {
    return [
        ...view.container.querySelectorAll(
            ':scope header [data-slot="breadcrumb-item"]',
        ),
    ].map((item) => textOf(item));
}

function OpenDocument({ title }: Readonly<{ title: string }>) {
    usePublishOpenDocument(title);
    return null;
}

function OpenedText({ title }: Readonly<{ title: string }>) {
    const { setOpenedTitle } = useEditing();
    useEffect(() => {
        setOpenedTitle(title);
    }, [setOpenedTitle, title]);
    return null;
}

async function render({
    account = MEMBER,
    document: openDocument,
    isOpen = true,
    locale = Locale.English,
    openedTitle,
    snapshot = sampleSnapshot(),
}: Shell = {}): Promise<Mounted> {
    const client = await seededSnapshotClient(snapshot);
    return mount(
        <WithSnapshot client={client}>
            <EditingProvider>
                <StructureDialogsProvider>
                    <ViewerProvider>
                        <OpenDocumentProvider>
                            {openDocument ? (
                                <OpenDocument title={openDocument} />
                            ) : null}
                            <SearchPaletteProvider>
                                <SidebarProvider defaultOpen={isOpen}>
                                    <AppSidebar account={account} />
                                    <SiteHeader actions={<SearchButton />} />
                                    {openedTitle === undefined ? null : (
                                        <OpenedText title={openedTitle} />
                                    )}
                                </SidebarProvider>
                            </SearchPaletteProvider>
                        </OpenDocumentProvider>
                    </ViewerProvider>
                </StructureDialogsProvider>
            </EditingProvider>
        </WithSnapshot>,
        locale,
    );
}

function sidebar(view: Mounted): HTMLElement | null {
    return view.container.querySelector(
        ':scope [data-slot="sidebar"][data-state]',
    );
}

function statusPanel(): HTMLElement | null {
    return document.body.querySelector('[data-slot="popover-content"]');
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
        ['/dashboard/foo', Locale.English, 'This page does not exist'],
        ['/book/foo', Locale.Persian, 'این صفحه وجود ندارد'],
        ['/research/foo', Locale.Dutch, 'Deze pagina bestaat niet'],
    ])(
        'says at %s in %s that there is no page',
        async (pathname, locale, title) => {
            address.pathname = pathname;
            view = await render({ locale });

            expect(crumbs(view)).toEqual([title]);
        },
    );

    it.each([
        [
            Locale.English,
            'Overview',
            ['Show or hide the sidebar', 'Back', 'Forward', 'Search the book'],
        ],
        [
            Locale.Persian,
            'نمای کلی',
            ['نمایش یا پنهان کردن نوار کناری', 'عقب', 'جلو', 'جست‌وجو در کتاب'],
        ],
    ])(
        'titles the page and names every button in %s',
        async (locale, title, names) => {
            view = await render({ locale });

            expect(textOf(view.container.querySelector('h1'))).toBe(title);
            expect(
                [...view.container.querySelectorAll(':scope header button')]
                    .filter(
                        (button) =>
                            !(
                                button instanceof HTMLElement &&
                                button.dataset.tone
                            ),
                    )
                    .map((button) => button.getAttribute('aria-label')),
            ).toEqual(names);
        },
    );

    it.each([Locale.English, Locale.Persian])(
        'links the name of the site to the overview in %s',
        async (locale) => {
            const site = textIn(locale, 'common.site');
            view = await render({ locale });
            const brand = view.container.querySelector(
                ':scope [data-sidebar="header"] a',
            );

            expect(brand?.getAttribute('href')).toBe('/dashboard');
            expect(textOf(brand)).toContain(site('name'));
            expect(textOf(brand)).toContain(site('reform'));
        },
    );

    it('says that the book is up to date', async () => {
        view = await render();

        expect(badge(view)?.getAttribute('aria-label')).toMatch(
            /^Updated .+\. The PDF has 60 pages\.$/u,
        );
        click(badge(view));
        expect(textOf(statusPanel())).toContain('The PDF has 60 pages.');
        expect(statusPanel()?.querySelector('a')).toBeNull();
    });

    it('leads from a failed update to its reasons', async () => {
        view = await render({
            locale: Locale.Persian,
            snapshot: failedSnapshot(),
        });

        expect(badge(view)?.getAttribute('aria-label')).toBe(
            `${leftToRight('PDF')} به‌روز نشد. ۱ خطا و ۱ هشدار. آخرین نسخه سالم نشان داده می‌شود.`,
        );
        click(badge(view));
        expect(statusPanel()?.querySelector('a')?.getAttribute('href')).toBe(
            '/dashboard#build',
        );
    });

    it('marks the current page in the Persian navigation', async () => {
        view = await render({ locale: Locale.Persian });
        const current = view.container.querySelectorAll(
            ':scope [data-slot="sidebar-pages"] [aria-current="page"]',
        );

        expect([...current].map((link) => textOf(link))).toEqual(['نمای کلی']);
    });

    it('names the chapter being edited, and a file the book does not know yet by its own title', async () => {
        address.pathname = '/edit';
        address.search = 'file=content/book/part-2/vision.md';
        view = await render();
        expect(crumbs(view)).toEqual(['Editor', 'Chapter 6: پشت‌بام سبز شهر']);
        view.unmount();

        address.search = 'file=content/book/loose.md';
        view = await render({ openedTitle: 'فصل تازه' });
        expect(crumbs(view)).toEqual(['Editor', 'فصل تازه']);
        view.unmount();

        address.search = 'file=content/book/book.yml';
        view = await render();
        expect(crumbs(view)).toEqual(['Editor', 'Order of the book']);
    });

    it('names the open document and the searched word', async () => {
        address.pathname = '/research';
        view = await render({ document: 'آموزش در ژاپن' });
        expect(crumbs(view)).toEqual(['Research', 'آموزش در ژاپن']);
        view.unmount();

        address.pathname = '/search';
        address.search = 'q=عدالت';
        view = await render();
        expect(crumbs(view)).toEqual(['Search', 'عدالت']);
        view.unmount();

        address.search = '';
        view = await render();
        expect(crumbs(view)).toEqual(['Search']);
    });

    it.each([
        [
            '/edit',
            'file=content/book/part-2/vision.md',
            `${isolated('Chapter 6')}: ${isolated('پشت‌بام سبز شهر')}`,
        ],
        ['/search', 'q=عدالت', 'عدالت'],
        ['/search', '', null],
    ])(
        'keeps the title of the browser tab right in %s?%s',
        async (pathname, search, name) => {
            document.title = 'old';
            address.pathname = pathname;
            address.search = search;
            view = await render();
            const page = pathname === '/edit' ? 'Editor' : 'Search';

            expect(document.title).toBe(
                `${tabTitle(name, page)} · Iran Strategic Development`,
            );
        },
    );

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
                account: {
                    member: {
                        email: 'mina@example.org',
                        id: 'mina',
                        name: ' ',
                    },
                },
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
                textOf(
                    view.container.querySelector(
                        ':scope [data-sidebar="header"] button',
                    ),
                ),
            ).toContain('Search the book');
            const overview = view.container.querySelector<HTMLElement>(
                ':scope [data-slot="sidebar-pages"] [aria-current="page"]',
            );
            focus(overview);
            const tooltip = document.body.querySelector<HTMLElement>(
                '[data-slot="tooltip-content"]',
            );
            expect(textOf(tooltip)).toContain('Overview');
            expect(tooltip?.hidden).toBe(false);
        });

        it('gives no second name to a page whose name is on the screen', async () => {
            view = await render();
            const overview = view.container.querySelector<HTMLElement>(
                ':scope [data-slot="sidebar-pages"] [aria-current="page"]',
            );

            focus(overview);

            expect(document.querySelector('[role="tooltip"]')).toBeNull();
            expect(overview?.hasAttribute('aria-describedby')).toBe(false);
        });

        it.each([
            ['/dashboard', '', true],
            ['/edit', 'file=content/book/part-2/vision.md', false],
        ])(
            'names the key of the sidebar at %s, but not where it means bold',
            async (pathname, search, hasKey) => {
                address.pathname = pathname;
                address.search = search;
                view = await render({ isOpen: false });

                focus(
                    view.container.querySelector<HTMLElement>(
                        ':scope [data-sidebar="trigger"]',
                    ),
                );
                const tooltip = document.body.querySelector(
                    '[data-slot="tooltip-content"]',
                );

                expect(textOf(tooltip)).toContain('Show or hide the sidebar');
                expect(tooltip?.querySelector('kbd') !== null).toBe(hasKey);
            },
        );

        it('opens again with the button in the header', async () => {
            view = await render({ isOpen: false });

            click(
                view.container.querySelector(
                    ':scope [aria-label="Show or hide the sidebar"]',
                ),
            );

            expect(sidebar(view)?.dataset.state).toBe('expanded');
            expect(sidebar(view)?.dataset.collapsible).toBe('');
        });
    });
});
