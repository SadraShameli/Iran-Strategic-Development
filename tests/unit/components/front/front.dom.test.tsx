import { afterEach, describe, expect, it, vi } from 'vitest';

import { Claim } from '~/components/front/Claim';
import { Cycles } from '~/components/front/Cycles';
import { Horizons } from '~/components/front/Horizons';
import { Numbers } from '~/components/front/Numbers';
import { PlanParts } from '~/components/front/PlanParts';
import { StoryProvider } from '~/components/front/StoryProvider';
import { type FrontPlan, shownParts } from '~/lib/front/frontPlan';
import { Locale } from '~/lib/i18n/Locale';

import { click, mount, type Mounted } from '../dom';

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

describe('the claim', () => {
    it('strikes out four phrases and keeps every word readable', () => {
        const page = show(<Claim />, Locale.Persian);
        const struck = [...page.querySelectorAll('[data-story="struck"]')];
        expect(struck.map((phrase) => phrase.textContent)).toEqual([
            'یک کتاب،',
            'یک آزمون،',
            'یک مدیر',
            'یک کمبود مالی',
        ]);
        expect(page.textContent).toContain(
            'بحران معماری نظامی است که میان هدف، مدیریت، معلم',
        );
    });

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
        const stop = page.querySelector('[aria-pressed]');
        expect(stop?.textContent).toBe('Stop the cycle');
        click(stop);
        expect(stop?.getAttribute('aria-pressed')).toBe('true');
        expect(stop?.textContent).toBe('Continue the cycle');
    });
});

describe('the plan', () => {
    it('translates known titles and marks the status', () => {
        const page = show(
            <PlanParts parts={shownParts(PLAN.parts, Locale.English)} />,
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
            <PlanParts parts={shownParts(PLAN.parts, Locale.Dutch)} />,
            Locale.Dutch,
        );
        expect(page.textContent).toContain('Eén stelsel in 2 delen');
        expect(page.textContent).toContain('2 hoofdstukken');
        expect(page.querySelector(':scope ol [lang="fa"]')).not.toBeNull();
    });

    it('counts in Persian digits', () => {
        const page = show(
            <PlanParts parts={shownParts(PLAN.parts, Locale.Persian)} />,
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
                title: 'باغ',
            })),
            parts: Array.from({ length: parts }, () => ({
                chapters: [],
                title: 'خاک',
            })),
        };
        expect(show(<Numbers plan={plan} />, locale).textContent).toContain(
            text,
        );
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
