import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted } from '~tests/unit/components/dom';

import { Claim } from '~/components/front/Claim';
import { CountUp } from '~/components/front/CountUp';
import { Cycles } from '~/components/front/Cycles';
import { Horizons } from '~/components/front/Horizons';
import { StudiedLands } from '~/components/front/Lands';
import { Numbers } from '~/components/front/Numbers';
import { PlanParts } from '~/components/front/PlanParts';
import { claimBeats } from '~/components/front/scene/timeline';
import { StoryProvider } from '~/components/front/StoryProvider';
import { type FrontPlan, shownPlan } from '~/lib/front/frontPlan';
import { Locale } from '~/lib/i18n/Locale';

const PLAN: FrontPlan = {
    countries: 2,
    documents: 9,
    looseChapters: [],
    parts: [
        {
            chapters: [
                { isWritten: true, title: 'سیمای باغچه‌های شهر' },
                { isWritten: false, title: 'فصلی بی‌ترجمه' },
            ],
            title: 'خاک و آب',
        },
        {
            chapters: [{ isWritten: false, title: 'بذرهای محله' }],
            title: 'برداشت محصول',
        },
    ],
};

vi.mock('~/lib/i18n/messages/en/bookTitles', () => ({
    ENGLISH_BOOK_TITLES: {
        'سیمای باغچه‌های شهر': 'A portrait of the city’s gardens',
    },
}));

const mounted: Mounted[] = [];

function show(element: React.ReactElement, locale: Locale): HTMLElement {
    const shown = mount(<StoryProvider>{element}</StoryProvider>, locale);
    mounted.push(shown);
    return shown.container;
}

afterEach(() => {
    for (const shown of mounted.splice(0)) shown.unmount();
    vi.unstubAllGlobals();
});

function buttonNamed(page: HTMLElement, name: string) {
    const button = [...page.querySelectorAll('button')].find(
        ({ textContent }) => textContent === name,
    );
    return button ?? null;
}

describe('the claim', () => {
    it('strikes out four phrases and keeps every word readable', () => {
        const page = show(<Claim />, Locale.Persian);
        const struck = [...page.querySelectorAll('[data-story="struck"]')];
        expect(struck.map((phrase) => phrase.textContent)).toEqual([
            'یک کتاب',
            'یک آزمون',
            'یک مدیر',
            'یک کمبود مالی',
        ]);
        expect(page.textContent).toContain(
            'بحران معماری نظامی است که میان هدف، مدیریت، معلم',
        );
    });

    it('may break inside a phrase, between its words only', () => {
        const page = show(<Claim />, Locale.English);
        const phrases = [...page.querySelectorAll('[data-story="struck"]')];
        const longest = phrases.at(-1);

        expect(
            [...(longest?.querySelectorAll('.front-stroke') ?? [])].map(
                (word) => word.textContent,
            ),
        ).toEqual(['one ', 'funding ', 'gap']);
        expect(longest?.querySelectorAll('wbr')).toHaveLength(2);
    });

    it.each(Object.values(Locale))(
        'rejects every wrong cause before the answer lights up in %s',
        (locale) => {
            const page = show(<Claim />, locale);
            const words = [...page.querySelectorAll('[data-story="word"]')];
            const beats = claimBeats(
                words.map(
                    (word) =>
                        word.querySelector('[data-story="struck"]') !== null,
                ),
            );
            const answer = words.findIndex((word) =>
                word.classList.contains('front-stressed'),
            );
            const rejected = beats.filter(({ struck }) => struck !== null);

            expect(rejected).toHaveLength(4);
            for (const { lit, struck } of rejected) {
                expect(struck?.start).toBeCloseTo(lit.end);
                expect(struck?.end).toBeLessThanOrEqual(
                    beats[answer]?.lit.start ?? 0,
                );
            }
            expect(Math.max(...beats.map(({ lit }) => lit.end))).toBeLessThan(
                0.85,
            );
        },
    );

    it('says the same in English', () => {
        const page = show(<Claim />, Locale.English);
        expect(page.querySelectorAll('[data-story="struck"]')).toHaveLength(4);
        expect(page.textContent).toContain(
            'It is a crisis in the architecture of a system that has built',
        );
    });
});

describe('the cycles', () => {
    it('can be stopped by the reader', () => {
        const page = show(<Cycles />, Locale.English);
        const stop = buttonNamed(page, 'Stop the cycle');
        click(stop);
        expect(stop?.textContent).toBe('Continue the cycle');
        expect(stop?.hasAttribute('aria-pressed')).toBe(false);
    });

    it('goes to the step the reader presses and stays there', () => {
        const page = show(<Cycles />, Locale.English);
        click(buttonNamed(page, '3Memorising the material'));

        expect(
            page.querySelector('[data-story="cycle-stage"]')?.textContent,
        ).toBe('Memorising the material');
        expect(page.querySelector('[aria-current="step"]')?.textContent).toBe(
            '3Memorising the material',
        );
        expect(buttonNamed(page, 'Continue the cycle')).not.toBeNull();
    });

    it('shows no keyboard ring on a tab that was clicked', () => {
        const page = show(<Cycles />, Locale.English);
        const tab = page.querySelectorAll<HTMLElement>('[role="tab"]')[1];
        if (!tab) throw new Error('no tab');
        const focus = vi.spyOn(tab, 'focus');
        act(() => {
            tab.dispatchEvent(
                new MouseEvent('mousedown', { bubbles: true, button: 0 }),
            );
        });

        expect(focus.mock.calls[0]).toEqual([{ focusVisible: false }]);
    });

    it('keeps the measured places when another cycle is chosen', () => {
        const page = show(<Cycles />, Locale.English);
        const places = () => [
            ...page.querySelectorAll(
                '[data-story="cycle-stage"], [data-story="calm"]',
            ),
        ];
        const before = places();
        const tab = page.querySelectorAll('[role="tab"]')[3];
        act(() => {
            tab?.dispatchEvent(
                new MouseEvent('mousedown', { bubbles: true, button: 0 }),
            );
        });

        expect(tab?.getAttribute('aria-selected')).toBe('true');
        expect(before).toHaveLength(4);
        expect(places()).toEqual(before);
        expect(places().every((place, at) => place === before[at])).toBe(true);
    });
});

describe('the plan', () => {
    it('translates known titles and marks the status', () => {
        const page = show(
            <PlanParts plan={shownPlan(PLAN, Locale.English)} />,
            Locale.English,
        );
        expect(page.textContent).toContain('One system in 2 parts');
        expect(page.textContent).toContain('2 chapters');
        expect(page.textContent).toContain('1 chapter');
        const [written, planned] = page.querySelectorAll(':scope ol li');
        expect(written?.textContent).toBe(
            'A portrait of the city’s gardenswritten',
        );
        expect(planned?.textContent).toContain('planned');
        const untranslated = planned?.querySelector('[lang="fa"]');
        expect(untranslated?.getAttribute('dir')).toBe('rtl');
    });

    it('is told in Dutch', () => {
        const page = show(
            <PlanParts plan={shownPlan(PLAN, Locale.Dutch)} />,
            Locale.Dutch,
        );
        expect(page.textContent).toContain('Eén stelsel in 2 delen');
        expect(page.textContent).toContain('2 hoofdstukken');
        expect(page.querySelector(':scope ol [lang="fa"]')).not.toBeNull();
    });

    it('counts in Persian digits', () => {
        const page = show(
            <PlanParts plan={shownPlan(PLAN, Locale.Persian)} />,
            Locale.Persian,
        );
        expect(page.textContent).toContain('یک نظام در ۲ بخش');
        expect(page.querySelector(':scope ol [lang]')).toBeNull();
    });
});

describe('the numbers', () => {
    it.each([
        [Locale.English, 0, 1, 'In 1 part.'],
        [Locale.English, 1, 2, 'In 2 parts, plus 1 chapter outside the parts.'],
        [
            Locale.English,
            3,
            2,
            'In 2 parts, plus 3 chapters outside the parts.',
        ],
        [Locale.Dutch, 0, 1, 'In 1 deel.'],
        [Locale.Dutch, 1, 2, 'In 2 delen, plus 1 hoofdstuk buiten de delen.'],
        [
            Locale.Dutch,
            3,
            2,
            'In 2 delen, plus 3 hoofdstukken buiten de delen.',
        ],
        [Locale.Persian, 0, 2, 'در ۲ بخش.'],
        [Locale.Persian, 1, 2, 'در ۲ بخش، همراه با ۱ فصل بیرون از بخش‌ها.'],
    ])('count in %s with %i loose chapters', (locale, loose, parts, text) => {
        const plan = {
            countries: 0,
            documents: 0,
            looseChapters: Array.from({ length: loose }, () => ({
                isWritten: false,
                partsBefore: 0,
                title: 'باغ',
            })),
            parts: Array.from({ length: parts }, () => ({
                chapters: [],
                title: 'خاک',
            })),
        };
        const page = show(<Numbers plan={plan} />, locale);
        expect(page.textContent).toContain(text);
    });
});

describe('the horizons', () => {
    it.each([
        [Locale.Persian, 'از ۱۴۰۵ تا ۱۴۵۰', '۱۴۱۵'],
        [Locale.English, 'From 2026 to 2071', '2036'],
        [Locale.Dutch, 'Van 2026 tot 2071', '2036'],
    ])('count in the calendar of %s', (locale, span, first) => {
        const page = show(<Horizons />, locale);
        expect(
            page.querySelector('[role="img"]')?.getAttribute('aria-label'),
        ).toBe(span);
        expect(page.querySelector(':scope ol li p')?.textContent).toBe(first);
    });
});

describe('the ten countries', () => {
    it.each([
        [Locale.English, '10 of the 13 countries studied'],
        [Locale.Dutch, '10 van de 13 landen'],
        [Locale.Persian, '۱۰ کشور از ۱۳ کشور'],
    ])('are a choice out of all studies in %s', (locale, text) => {
        expect(
            show(<StudiedLands studied={13} />, locale).textContent,
        ).toContain(text);
    });

    it('say nothing about a choice when there are no more studies', () => {
        const page = show(<StudiedLands studied={2} />, Locale.English);
        expect(page.textContent).not.toContain('countries studied');
    });
});

describe('the chapters outside the parts', () => {
    it('stand between the parts where the book has them', () => {
        const plan = {
            ...PLAN,
            looseChapters: [
                { isWritten: true, partsBefore: 0, title: 'پیش از کاشت' },
                { isWritten: true, partsBefore: 1, title: 'میان دو فصل' },
            ],
        };
        const text = show(
            <PlanParts plan={shownPlan(plan, Locale.Persian)} />,
            Locale.Persian,
        ).textContent;
        const places = [
            'پیش از کاشت',
            'خاک و آب',
            'میان دو فصل',
            'برداشت محصول',
        ].map((title) => text.indexOf(title));

        expect(places.every((place) => place >= 0)).toBe(true);
        expect(places).toEqual(places.toSorted((a, b) => a - b));
    });
});

function counting() {
    const seen: { tell?: (share: number) => void } = {};
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
        frames.push(frame);
        return frames.length;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            readonly disconnect = vi.fn();
            readonly observe = vi.fn();
            constructor(tell: (entries: unknown[]) => void) {
                seen.tell = (intersectionRatio) => {
                    act(() => {
                        tell([{ intersectionRatio }]);
                    });
                };
            }
        },
    );
    const page = show(<CountUp value={153} />, Locale.English);
    const shown = () => page.querySelector('[aria-hidden]')?.textContent;
    return { frames, seen, shown };
}

describe('the counting number', () => {
    it('is zero before it comes into view and only goes up', () => {
        const { frames, seen, shown } = counting();
        seen.tell?.(0);
        expect(shown()).toBe('0');

        seen.tell?.(1);
        expect(frames).toHaveLength(1);
        expect(shown()).toBe('0');
    });

    it('stays as it is when the reader already sees it', () => {
        const { frames, seen, shown } = counting();
        seen.tell?.(1);

        expect(frames).toHaveLength(0);
        expect(shown()).toBe('153');
    });

    it('does not jump to zero when a part of it is already seen', () => {
        const { frames, seen, shown } = counting();
        seen.tell?.(0.4);
        expect(shown()).toBe('153');

        seen.tell?.(1);
        expect(frames).toHaveLength(0);
        expect(shown()).toBe('153');
    });
});
