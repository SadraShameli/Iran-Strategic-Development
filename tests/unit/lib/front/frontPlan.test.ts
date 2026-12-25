import { describe, expect, it } from 'vitest';

import {
    type FrontPlan,
    localizedTitle,
    planTotals,
    shownPlan,
} from '~/lib/front/frontPlan';
import { Locale } from '~/lib/i18n/Locale';
import { ENGLISH_BOOK_TITLES } from '~/lib/i18n/messages/en/bookTitles';
import { DUTCH_BOOK_TITLES } from '~/lib/i18n/messages/nl/bookTitles';

const PLAN: FrontPlan = {
    countries: 2,
    documents: 5,
    looseChapters: [{ isWritten: true, partsBefore: 1, title: 'پیش از کاشت' }],
    parts: [
        {
            chapters: [
                { isWritten: true, title: 'خاک برگ' },
                { isWritten: false, title: 'آبیاری شبانه' },
            ],
            title: 'خاک و آب',
        },
        { chapters: [], title: 'پشت‌بام' },
    ],
};

describe('planTotals', () => {
    it('counts the chapters of every part and those outside the parts', () => {
        expect(planTotals(PLAN)).toEqual({
            chapters: 3,
            loose: 1,
            parts: 2,
            written: 2,
        });
    });
});

describe('localizedTitle', () => {
    it('translates a known title in every language but Persian', () => {
        const [title = '', english] =
            Object.entries(ENGLISH_BOOK_TITLES)[0] ?? [];
        const [, dutch] = Object.entries(DUTCH_BOOK_TITLES)[0] ?? [];

        expect(localizedTitle(title, Locale.Dutch)).toEqual({
            locale: Locale.Dutch,
            text: dutch,
        });
        expect(localizedTitle(title, Locale.English)).toEqual({
            locale: Locale.English,
            text: english,
        });
        expect(localizedTitle(title, Locale.Persian)).toEqual({
            locale: Locale.Persian,
            text: title,
        });
    });

    it.each([Locale.Dutch, Locale.English])(
        'keeps the Persian title when a chapter has no translation in %s yet',
        (locale) => {
            expect(localizedTitle('فصلی تازه', locale)).toEqual({
                locale: Locale.Persian,
                text: 'فصلی تازه',
            });
        },
    );
});

it.each(['constructor', '__proto__'])(
    'shows a chapter called %s by its own title',
    (title) => {
        expect(localizedTitle(title, Locale.Dutch).text).toBe(title);
    },
);

describe('shownParts', () => {
    it('gives the title of every part and chapter in the language of the page', () => {
        const [title = '', english = ''] =
            Object.entries(ENGLISH_BOOK_TITLES)[0] ?? [];
        const parts = [
            { chapters: [{ isWritten: true, title: 'خاک برگ' }], title },
        ];

        const looseChapters = [{ isWritten: false, partsBefore: 1, title }];

        expect(shownPlan({ looseChapters, parts }, Locale.English)).toEqual({
            looseChapters: [
                {
                    isWritten: false,
                    partsBefore: 1,
                    title: { locale: Locale.English, text: english },
                },
            ],
            parts: [
                {
                    chapters: [
                        {
                            isWritten: true,
                            title: { locale: Locale.Persian, text: 'خاک برگ' },
                        },
                    ],
                    title: { locale: Locale.English, text: english },
                },
            ],
        });
    });
});
