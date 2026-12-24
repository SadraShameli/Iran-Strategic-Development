import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DashboardAccount } from '~/components/access/dashboardAccount';

import { AccountMenu } from '~/components/access/AccountMenu';
import { Locale } from '~/lib/i18n/Locale';
import { CONTACT_PATH, INSTAGRAM_URL } from '~/lib/site/contact';

import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
} from '../dom';

const auth = vi.hoisted(() => ({ getSession: vi.fn(), signOut: vi.fn() }));
const theme = vi.hoisted(() => ({
    current: { setTheme: vi.fn(), theme: 'system' },
}));

vi.mock('~/lib/access/authClient', () => ({ authClient: auth }));
vi.mock('next-themes', () => ({ useTheme: () => theme.current }));

const assign = vi.fn();
const MEMBER: DashboardAccount = {
    member: { email: 'mina@example.org', name: 'Mina' },
};

function chooseLanguage(choice: string): void {
    click(roleNamed('menuitem', 'زبان'));
    click(roleNamed('menuitemradio', choice));
}

function items(role: string): string[] {
    return [
        ...document.body.querySelectorAll(`[role="${CSS.escape(role)}"]`),
    ].map((item) => item.getAttribute('aria-label') ?? textOf(item));
}

function linkOf(name: string): null | string | undefined {
    return roleNamed('menuitem', name)?.getAttribute('href');
}

describe('AccountMenu', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        auth.getSession.mockResolvedValue({ data: null });
        auth.signOut.mockResolvedValue({});
        theme.current = { setTheme: vi.fn(), theme: 'system' };
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.resetAllMocks();
        vi.unstubAllGlobals();
    });

    async function open(
        account?: DashboardAccount,
        locale = Locale.English,
        pathname = '/',
    ): Promise<void> {
        view = mount(
            <AccountMenu account={account}>
                <button type="button">menu</button>
            </AccountMenu>,
            locale,
        );
        vi.stubGlobal('location', {
            assign,
            hash: '#plan',
            pathname,
            search: '?q=1',
        });
        await toggle();
    }

    async function toggle(): Promise<void> {
        press(view?.container.querySelector('button') ?? null, 'Enter');
        await settle();
    }

    describe('on the public site', () => {
        it.each([
            [Locale.English, 'Log in', 'Contact', 'Log out'],
            [Locale.Persian, 'ورود', 'تماس', 'خروج'],
        ])(
            'offers the login to a visitor in %s',
            async (locale, login, contact, logout) => {
                await open(undefined, locale);

                expect(linkOf(login)).toBe('/login');
                expect(linkOf(contact)).toBe(CONTACT_PATH);
                expect(roleNamed('menuitem', logout)).toBeNull();
            },
        );

        it('offers the workspace to someone who is still logged in', async () => {
            auth.getSession.mockResolvedValue({ data: { user: {} } });

            await open();

            expect(linkOf('Workspace')).toBe('/dashboard');
            expect(roleNamed('menuitem', 'Log in')).toBeNull();
            expect(roleNamed('menuitem', 'Log out')).not.toBeNull();
        });

        it('keeps the login when the session cannot be checked', async () => {
            auth.getSession.mockRejectedValue(new Error('offline'));

            await open();

            expect(linkOf('Log in')).toBe('/login');
        });

        it('asks for the session once, and only when the menu opens', async () => {
            view = mount(
                <AccountMenu>
                    <button type="button">menu</button>
                </AccountMenu>,
            );
            expect(auth.getSession).not.toHaveBeenCalled();

            await toggle();
            press(roleNamed('menu', ''), 'Escape');
            await settle();
            expect(items('menu')).toEqual([]);
            await toggle();

            expect(items('menu')).toHaveLength(1);
            expect(auth.getSession).toHaveBeenCalledTimes(1);
        });
    });

    describe('in the workspace', () => {
        it('leads back to the site and never asks for the session', async () => {
            await open(MEMBER);

            expect(linkOf('Public website')).toBe('/');
            expect(roleNamed('menuitem', 'Log in')).toBeNull();
            expect(auth.getSession).not.toHaveBeenCalled();
        });

        it('has no log out where nobody had to log in', async () => {
            await open({ member: null });

            expect(linkOf('Public website')).toBe('/');
            expect(roleNamed('menuitem', 'Log out')).toBeNull();
        });

        it.each([
            ['/dashboard', '/'],
            ['/en/dashboard', '/en'],
        ])('logs out from %s to %s', async (pathname, home) => {
            await open(MEMBER, Locale.English, pathname);

            click(roleNamed('menuitem', 'Log out'));
            await settle();

            expect(auth.signOut).toHaveBeenCalledTimes(1);
            expect(assign).toHaveBeenCalledWith(home);
        });
    });

    it('opens Instagram in a new tab and says so', async () => {
        await open();
        const link = roleNamed(
            'menuitem',
            'Instagram page, opens in a new tab',
        );

        expect(link?.getAttribute('href')).toBe(INSTAGRAM_URL);
        expect(link?.getAttribute('target')).toBe('_blank');
        expect(link?.getAttribute('rel')).toContain('noopener');
    });

    describe('the language', () => {
        it('shows the current one and names each in its own language', async () => {
            await open(undefined, Locale.Persian);

            expect(textOf(roleNamed('menuitem', 'زبان'))).toBe('زبانفارسی');
            click(roleNamed('menuitem', 'زبان'));
            expect(items('menuitemradio')).toEqual([
                'فارسی',
                'English',
                'Nederlands',
            ]);
            expect(
                roleNamed('menuitemradio', 'فارسی')?.getAttribute(
                    'aria-checked',
                ),
            ).toBe('true');
            const english = roleNamed('menuitemradio', 'English');
            expect(
                english?.querySelector('[lang="en"]')?.getAttribute('dir'),
            ).toBe('ltr');
        });

        it('opens the same place in the other language', async () => {
            await open(undefined, Locale.Persian, '/contact');

            chooseLanguage('English');

            expect(assign).toHaveBeenCalledWith('/en/contact?q=1#plan');
        });

        it('stays where it is when the current one is chosen', async () => {
            await open(undefined, Locale.Persian);

            chooseLanguage('فارسی');

            expect(assign).not.toHaveBeenCalled();
        });
    });

    describe('the theme', () => {
        it.each([
            [Locale.English, 'Theme', ['Dark', 'Light', 'System'], 'Dark'],
            [
                Locale.Persian,
                'پوسته',
                ['تیره', 'روشن', 'هماهنگ با سیستم'],
                'تیره',
            ],
        ])(
            'offers three in %s and stays open to compare them',
            async (locale, row, names, dark) => {
                await open(undefined, locale);
                expect(textOf(roleNamed('menuitem', row))).toBe(
                    `${row}${names[2] ?? ''}`,
                );

                click(roleNamed('menuitem', row));
                expect(items('menuitemradio')).toEqual(names);
                click(roleNamed('menuitemradio', dark));

                expect(theme.current.setTheme).toHaveBeenCalledWith('dark');
                expect(items('menuitemradio')).toEqual(names);
            },
        );

        it('marks the chosen one', async () => {
            theme.current = { setTheme: vi.fn(), theme: 'light' };
            await open();

            click(roleNamed('menuitem', 'Theme'));

            expect(
                roleNamed('menuitemradio', 'Light')?.getAttribute(
                    'aria-checked',
                ),
            ).toBe('true');
        });
    });
});
