import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { Closing } from '~/components/front/Closing';
import { FrontFooter } from '~/components/front/FrontFooter';
import { FrontHeader } from '~/components/front/FrontHeader';
import { LightTrail } from '~/components/front/LightTrail';
import { FrontSection } from '~/components/front/sections';
import { StoryProvider, useStory } from '~/components/front/StoryProvider';
import type { StoryState } from '~/components/front/StoryState';
import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { CONTACT_PATH, INSTAGRAM_URL, PRIVACY_PATH } from '~/lib/site/contact';

const address = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({ usePathname: () => address.pathname }));
const session = vi.hoisted(() => ({ memberId: null as null | string }));
vi.mock('~/lib/access/loginRequests', () => ({
    readMemberId: () => Promise.resolve(session.memberId),
}));

const LAST_WORD_TIED = /\u{A0}\S+$/u;
const NAMES = ['problem', 'school', 'lands', 'plan', 'horizons'] as const;
const SECTIONS = new Set<string | undefined>(Object.values(FrontSection));

function links(page: HTMLElement): HTMLAnchorElement[] {
    return [...page.querySelectorAll<HTMLAnchorElement>(':scope nav a')];
}

function milestones(page: HTMLElement): HTMLElement[] {
    return [...page.querySelectorAll<HTMLElement>('[data-story="milestone"]')];
}

describe('the frame of the public pages', () => {
    let view: Mounted | undefined;
    const story: { current: null | StoryState } = { current: null };

    afterEach(() => {
        view?.unmount();
        view = undefined;
        story.current = null;
        address.pathname = '/';
        session.memberId = null;
        document.body.replaceChildren();
    });

    function HoldStory() {
        const held = useStory();
        return (
            <span
                ref={() => {
                    story.current = held;
                }}
            />
        );
    }

    function header(locale: Locale): HTMLElement {
        view = mount(
            <StoryProvider>
                <FrontHeader contentId="problem" hasStory />
                <HoldStory />
            </StoryProvider>,
            locale,
        );
        return view.container;
    }

    function plainHeader(locale: Locale, pathname: string): HTMLElement {
        address.pathname = pathname;
        view = mount(<FrontHeader contentId="write" />, locale);
        return view.container;
    }

    describe('the header', () => {
        it.each([
            [
                Locale.English,
                'Sections of the website',
                [
                    'Problem',
                    'Future school',
                    'Other countries',
                    'Plan',
                    'Horizon 2071',
                ],
            ],
            [
                Locale.Persian,
                'بخش‌های وب‌سایت',
                [
                    'مسئله',
                    'مدرسه آینده',
                    'تجربه‌های جهانی',
                    'ساختار طرح',
                    'افق ۱۴۵۰',
                ],
            ],
        ])('links the sections of the story in %s', (locale, label, names) => {
            const page = header(locale);

            expect(page.querySelector('nav')?.getAttribute('aria-label')).toBe(
                label,
            );
            expect(links(page).map((link) => textOf(link))).toEqual(names);
            expect(
                links(page).map((link) => link.getAttribute('href')),
            ).toEqual(['#problem', '#school', '#lands', '#plan', '#horizons']);
        });

        it.each([
            [Locale.English, 'Contact', 'Account and settings'],
            [Locale.Persian, 'تماس', 'حساب و تنظیمات'],
        ])(
            'keeps contact and the account one step away in %s',
            async (locale, contact, account) => {
                const page = header(locale);
                const link = page.querySelector(
                    `a[aria-label="${CSS.escape(contact)}"]`,
                );
                expect(link?.getAttribute('href')).toBe(CONTACT_PATH);
                expect(link?.getAttribute('aria-current')).toBeNull();

                press(
                    page.querySelector(
                        `button[aria-label="${CSS.escape(account)}"]`,
                    ),
                    'Enter',
                );
                await settle();

                expect(
                    roleNamed(
                        'menuitem',
                        textIn(locale, 'access')('title'),
                    )?.getAttribute('href'),
                ).toBe('/login');
            },
        );

        it('offers the same sections in a menu where the bar is narrow', async () => {
            const page = header(Locale.Persian);

            press(page.querySelector('button[aria-label="منو"]'), 'Enter');
            await settle();

            expect(
                [...document.body.querySelectorAll('[role="menuitem"]')].map(
                    (item) => [textOf(item), item.getAttribute('href')],
                ),
            ).toEqual(
                links(page).map((link) => [
                    textOf(link),
                    link.getAttribute('href'),
                ]),
            );
        });

        it('goes home from the name and skips to the text', () => {
            const page = header(Locale.English);
            const home = page.querySelector('a[href="/"]');

            expect(textOf(home)).toContain(
                textIn(Locale.English, 'common.site')('name'),
            );
            expect(textOf(page.querySelector('a'))).toBe('Skip to content');
            expect(page.querySelector('a')?.getAttribute('href')).toBe(
                '#problem',
            );
        });

        it('marks the section being read', () => {
            const page = header(Locale.English);
            const current = () =>
                links(page)
                    .filter(
                        (link) => link.getAttribute('aria-current') === 'true',
                    )
                    .map((link) => textOf(link));
            expect(current()).toEqual([]);

            act(() => {
                story.current?.update({ section: FrontSection.Plan });
            });

            expect(current()).toEqual(['Plan']);
        });

        it('lights the way with one silent milestone under each section', () => {
            const page = header(Locale.English);

            const marked = milestones(page).map((mark) => mark.dataset.for);
            expect(marked).toHaveLength(SECTIONS.size);
            expect(new Set(marked)).toEqual(SECTIONS);
            expect(
                milestones(page).every(
                    (mark) => mark.getAttribute('aria-hidden') === 'true',
                ),
            ).toBe(true);
            expect(page.querySelectorAll('[data-story="read"]')).toHaveLength(
                1,
            );
        });

        it('marks the section being read in the menu too', async () => {
            const page = header(Locale.English);
            act(() => {
                story.current?.update({ section: FrontSection.Lands });
            });

            press(page.querySelector('button[aria-label="Menu"]'), 'Enter');
            await settle();

            expect(
                [...document.querySelectorAll('[role="menuitem"]')]
                    .filter((item) => item.hasAttribute('aria-current'))
                    .map((item) => textOf(item)),
            ).toEqual(['Other countries']);
        });

        it('stands without a story on a page that is not in it', () => {
            const page = plainHeader(Locale.English, '/login');

            expect(
                links(page).map((link) => link.getAttribute('href')),
            ).toContain('/#plan');
            expect(page.querySelector('[aria-current="page"]')).toBeNull();
            expect(page.querySelector('[data-story]')).toBeNull();
        });

        it('leads back into the story from the contact page', () => {
            const page = plainHeader(Locale.Persian, CONTACT_PATH);

            expect(
                links(page).map((link) => link.getAttribute('href')),
            ).toEqual([
                '/#problem',
                '/#school',
                '/#lands',
                '/#plan',
                '/#horizons',
            ]);
            expect(
                page
                    .querySelector('a[aria-label="تماس"]')
                    ?.getAttribute('aria-current'),
            ).toBe('page');
            expect(page.querySelector('a')?.getAttribute('href')).toBe(
                '#write',
            );
            expect(milestones(page)).toHaveLength(0);
            expect(page.querySelector('[data-story="read"]')).toBeNull();
        });
    });

    it('draws a trail that only eyes notice, under the name of its story', () => {
        view = mount(<LightTrail className="top-0" story="lands-trail" />);
        const trail = view.container.querySelector<HTMLElement>(
            '[data-story="lands-trail"]',
        );

        expect(trail?.getAttribute('aria-hidden')).toBe('true');
        expect(textOf(trail)).toBe('');
        expect(trail?.querySelector('.front-trail-dot')).not.toBeNull();
    });

    describe('the footer', () => {
        it.each([
            [
                Locale.English,
                'Contact',
                'Member login',
                'Instagram page, opens in a new tab',
            ],
            [
                Locale.Persian,
                'تماس',
                'ورود اعضا',
                'صفحه اینستاگرام، در زبانه تازه باز می‌شود',
            ],
        ])(
            'leads home, to contact and to the login in %s',
            async (locale, contact, members, instagram) => {
                view = mount(<FrontFooter />, locale);
                await settle();
                const targets = [
                    ...view.container.querySelectorAll(':scope footer a'),
                ].map((link) => [
                    link.getAttribute('aria-label') ?? textOf(link),
                    link.getAttribute('href'),
                ]);

                expect(targets).toEqual([
                    [textIn(locale, 'common.site')('name'), '/'],
                    [contact, CONTACT_PATH],
                    [instagram, INSTAGRAM_URL],
                    ...NAMES.map((name) => [
                        textIn(locale, 'front.nav')(name),
                        `/#${name}`,
                    ]),
                    [textIn(locale, 'front.closing')('privacy'), PRIVACY_PATH],
                    [members, '/login'],
                ]);
            },
        );

        it('offers the languages of the header menu, the current one chosen', async () => {
            view = mount(<FrontFooter />, Locale.Dutch);
            await settle();
            const button = view.container.querySelector('footer button');
            expect(textOf(button)).toBe('Taal Nederlands');

            press(button, 'Enter');
            await settle();

            const choices = [
                ...document.querySelectorAll('[role="menuitemradio"]'),
            ].map((choice) => [
                textOf(choice),
                choice.getAttribute('aria-checked'),
            ]);
            expect(choices).toHaveLength(LOCALES.length);
            expect(
                choices.filter(([, isChosen]) => isChosen === 'true'),
            ).toEqual([['Nederlands', 'true']]);
        });

        it('leads to the sections on its own page, and only to a plan there is', async () => {
            view = mount(<FrontFooter hasPlan={false} hasStory />);
            await settle();

            expect(
                [...view.container.querySelectorAll('footer li a')].map(
                    (link) => link.getAttribute('href'),
                ),
            ).toEqual(['#problem', '#school', '#lands', '#horizons']);
        });

        it('offers the themes of the header menu, and stays open to compare them', async () => {
            view = mount(<FrontFooter />);
            await settle();
            const button = [...view.container.querySelectorAll('button')].find(
                (one) => textOf(one).startsWith('Theme'),
            );

            press(button ?? null, 'Enter');
            await settle();
            const choices = () => [
                ...document.querySelectorAll('[role="menuitemradio"]'),
            ];
            expect(choices()).toHaveLength(3);
            click(choices()[0] ?? null);
            await settle();

            expect(choices()).toHaveLength(3);
        });

        it('offers the workspace to a member', async () => {
            session.memberId = 'mina';
            view = mount(<FrontFooter />);
            await settle();

            const links = [...view.container.querySelectorAll('a')];
            expect(
                links
                    .filter(
                        (link) => link.getAttribute('href') === '/dashboard',
                    )
                    .map((link) => textOf(link)),
            ).toEqual(['Workspace']);
            expect(
                links.some((link) => link.getAttribute('href') === '/login'),
            ).toBe(false);
        });

        it.each([Locale.English, Locale.Dutch])(
            'stands under a sentence whose last word is not alone in %s',
            async (locale) => {
                view = mount(<Closing />, locale);
                await settle();

                expect(
                    view.container.querySelector('blockquote')?.textContent,
                ).toMatch(LAST_WORD_TIED);
            },
        );

        it('marks the page the reader is on', async () => {
            address.pathname = CONTACT_PATH;
            view = mount(<FrontFooter />);
            await settle();

            expect(
                [
                    ...view.container.querySelectorAll('[aria-current="page"]'),
                ].map((link) => textOf(link)),
            ).toEqual(['Contact']);
        });

        it.each([Locale.English, Locale.Persian])(
            'says in %s who is behind the book and who owns it',
            async (locale) => {
                const closing = textIn(locale, 'front.closing');
                view = mount(<FrontFooter />, locale);
                await settle();
                const text = textOf(view.container);

                for (const line of [
                    closing('tagline'),
                    closing('founder'),
                    closing('volume'),
                    closing('rights'),
                ]) {
                    expect(text).toContain(line);
                }
            },
        );
    });
});
