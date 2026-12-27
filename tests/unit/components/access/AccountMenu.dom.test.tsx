import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { AccountMenu } from '~/components/access/AccountMenu';
import type { DashboardAccount } from '~/components/access/dashboardAccount';
import { FrontFooter } from '~/components/front/FrontFooter';
import { MovingProvider } from '~/components/moving/MovingProvider';
import { Locale } from '~/lib/i18n/Locale';
import { RequestError } from '~/lib/request/requestFailure';
import { CONTACT_PATH, INSTAGRAM_URL } from '~/lib/site/contact';

const auth = vi.hoisted(() => ({ endSession: vi.fn(), readMemberId: vi.fn() }));
const place = vi.hoisted(() => ({ pathname: '/' }));
const theme = vi.hoisted(() => ({
    current: { setTheme: vi.fn(), theme: 'system' },
}));

vi.mock('~/lib/access/loginRequests', () => auth);
vi.mock('next/navigation', () => ({ usePathname: () => place.pathname }));
vi.mock('next-themes', () => ({ useTheme: () => theme.current }));

const assign = vi.fn();
const CHECKING = 'Checking whether you are logged in';
const REFUSED = RequestError.answered(429);
const MEMBER: DashboardAccount = {
    member: { email: 'mina@example.org', id: 'mina', name: 'Mina' },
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

function languageRow(): HTMLElement | null {
    return roleNamed('menuitem', 'Language');
}

function linkOf(name: string): null | string | undefined {
    return roleNamed('menuitem', name)?.getAttribute('href');
}

describe('AccountMenu', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        auth.readMemberId.mockResolvedValue(null);
        auth.endSession.mockResolvedValue(undefined);
        theme.current = { setTheme: vi.fn(), theme: 'system' };
        place.pathname = '/';
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.useRealTimers();
        vi.resetAllMocks();
        vi.unstubAllGlobals();
    });

    async function open(
        account?: DashboardAccount,
        locale = Locale.English,
        pathname = '/',
    ): Promise<void> {
        view = mount(
            <MovingProvider>
                <AccountMenu account={account}>
                    <button type="button">menu</button>
                </AccountMenu>
            </MovingProvider>,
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
            auth.readMemberId.mockResolvedValue('mina');

            await open();

            expect(linkOf('Workspace')).toBe('/dashboard');
            expect(roleNamed('menuitem', 'Log in')).toBeNull();
            expect(roleNamed('menuitem', 'Log out')).not.toBeNull();
        });

        it.each([
            ['refuses', () => Promise.reject(REFUSED)],
            ['is out of reach', () => Promise.reject(new Error('offline'))],
        ])(
            'takes nobody for a visitor while the server %s, and asks again',
            async (_, answer) => {
                auth.readMemberId.mockImplementation(answer);

                await open();

                expect(items('menuitem')[0]).toBe(CHECKING);
                expect(roleNamed('menuitem', 'Log in')).toBeNull();
                expect(roleNamed('menuitem', 'Workspace')).toBeNull();
                expect(roleNamed('menuitem', 'Log out')).toBeNull();

                press(roleNamed('menu', ''), 'Escape');
                await settle();
                auth.readMemberId.mockResolvedValue('mina');
                await toggle();

                expect(linkOf('Workspace')).toBe('/dashboard');
                expect(roleNamed('menuitem', 'Log out')).not.toBeNull();
            },
        );

        it('logs out only the member it was shown for', async () => {
            auth.readMemberId.mockResolvedValue('mina');
            await open();

            click(roleNamed('menuitem', 'Log out'));
            await settle();

            expect(auth.endSession).toHaveBeenCalledExactlyOnceWith('mina');
        });

        it('asks again by itself, each time after a longer pause', async () => {
            vi.useFakeTimers();
            auth.readMemberId.mockRejectedValue(REFUSED);
            view = mount(
                <AccountMenu>
                    <button type="button">menu</button>
                </AccountMenu>,
            );
            const asked: number[] = [];
            for (const pause of [0, 1900, 200, 3700, 400]) {
                await act(() => vi.advanceTimersByTimeAsync(pause));
                asked.push(auth.readMemberId.mock.calls.length);
            }

            expect(asked).toEqual([1, 1, 2, 2, 3]);
        });

        it('tells every part of the page from one answer', async () => {
            auth.readMemberId.mockResolvedValue('mina');
            view = mount(
                <>
                    <AccountMenu>
                        <button type="button">menu</button>
                    </AccountMenu>
                    <FrontFooter />
                </>,
            );
            await settle();

            expect(auth.readMemberId).toHaveBeenCalledTimes(1);
            expect(
                view.container.querySelector(
                    ':scope footer a[href$="/dashboard"]',
                ),
            ).not.toBeNull();
        });

        it('never offers the login before it knows who is there', async () => {
            const session = Promise.withResolvers<string>();
            auth.readMemberId.mockReturnValue(session.promise);

            await open();

            expect(roleNamed('menuitem', 'Log in')).toBeNull();
            const [waiting] = items('menuitem');
            expect(waiting).toBe(CHECKING);
            const before = items('menuitem').slice(1);

            session.resolve('mina');
            await settle();

            expect(linkOf('Workspace')).toBe('/dashboard');
            expect(items('menuitem')).toEqual([
                'Workspace',
                ...before,
                'Log out',
            ]);
        });

        it('asks for the session once, before the menu opens', async () => {
            view = mount(
                <AccountMenu>
                    <button type="button">menu</button>
                </AccountMenu>,
            );
            await settle();
            expect(auth.readMemberId).toHaveBeenCalledTimes(1);

            await toggle();
            press(roleNamed('menu', ''), 'Escape');
            await settle();
            expect(items('menu')).toEqual([]);
            await toggle();

            expect(items('menu')).toHaveLength(1);
            expect(auth.readMemberId).toHaveBeenCalledTimes(1);
        });
    });

    describe('in the workspace', () => {
        it('leads back to the site and never asks for the session', async () => {
            await open(MEMBER);

            expect(linkOf('Public website')).toBe('/');
            expect(roleNamed('menuitem', 'Log in')).toBeNull();
            expect(auth.readMemberId).not.toHaveBeenCalled();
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

            expect(auth.endSession).toHaveBeenCalledExactlyOnceWith('mina');
            expect(assign).toHaveBeenCalledWith(home);
        });
    });

    describe('a press that leaves the page', () => {
        const isLeaving = () =>
            document.documentElement.dataset.leaving !== undefined;
        const comeBack = () => {
            act(() => {
                globalThis.dispatchEvent(
                    Object.assign(new Event('pageshow'), { persisted: true }),
                );
            });
            return settle();
        };

        it('shows at once that logging out is on its way, until the next page is there', async () => {
            const answer = Promise.withResolvers<undefined>();
            auth.endSession.mockReturnValue(answer.promise);
            await open(MEMBER);

            click(roleNamed('menuitem', 'Log out'));
            expect(isLeaving()).toBe(true);
            expect(assign).not.toHaveBeenCalled();
            answer.resolve(undefined);
            await settle();
            expect(assign).toHaveBeenCalledTimes(1);
            expect(isLeaving()).toBe(true);
            await comeBack();

            expect(isLeaving()).toBe(false);
        });

        it('takes the sign away when logging out did not work', async () => {
            auth.endSession.mockRejectedValue(REFUSED);
            await open(MEMBER);

            click(roleNamed('menuitem', 'Log out'));
            await settle();

            expect(assign).not.toHaveBeenCalled();
            expect(isLeaving()).toBe(false);
        });

        it('shows at once that another language is on its way', async () => {
            await open(undefined, Locale.Persian);

            chooseLanguage('English');
            await settle();
            expect(assign).toHaveBeenCalledTimes(1);
            expect(isLeaving()).toBe(true);
            await comeBack();

            expect(isLeaving()).toBe(false);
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

    it.each([
        [CONTACT_PATH, 'Contact'],
        ['/login', 'Log in'],
    ])('marks where the reader already is on %s', async (pathname, row) => {
        place.pathname = pathname;
        await open();

        expect(
            [...document.querySelectorAll('[role="menuitem"]')]
                .filter((item) => item.getAttribute('aria-current') === 'page')
                .map((item) => textOf(item)),
        ).toEqual([row]);
    });

    describe('the language', () => {
        it('folds open inside the menu, and closes again', async () => {
            await open();
            expect(languageRow()?.getAttribute('aria-expanded')).toBe('false');

            click(languageRow());
            expect(languageRow()?.getAttribute('aria-expanded')).toBe('true');
            expect(items('menu')).toHaveLength(1);
            expect(items('menuitemradio')).toHaveLength(3);

            click(languageRow());
            expect(items('menuitemradio')).toEqual([]);
        });

        it('takes no choice from the second half of a double click', async () => {
            await open(undefined, Locale.Persian);
            click(roleNamed('menuitem', 'زبان'));
            act(() => {
                roleNamed('menuitemradio', 'English')?.dispatchEvent(
                    new MouseEvent('click', {
                        bubbles: true,
                        cancelable: true,
                        detail: 2,
                    }),
                );
            });

            expect(assign).not.toHaveBeenCalled();
        });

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
