import { describe, expect, it } from 'vitest';

import {
    type FrontPlan,
    localizedTitle,
    planTotals,
    shownPlan,
} from '~/lib/front/frontPlan';
import { Locale } from '~/lib/i18n/Locale';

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
    const title = 'خاک برگ';

    it('takes the translation of the author in every language but Persian', () => {
        const chapter = {
            title,
            titles: { en: 'Leaf mould', nl: 'Bladaarde' },
        };

        expect(localizedTitle(chapter, Locale.Dutch)).toEqual({
            locale: Locale.Dutch,
            text: 'Bladaarde',
        });
        expect(localizedTitle(chapter, Locale.English)).toEqual({
            locale: Locale.English,
            text: 'Leaf mould',
        });
        expect(localizedTitle(chapter, Locale.Persian)).toEqual({
            locale: Locale.Persian,
            text: title,
        });
    });

    it('keeps the Persian title while a language has no translation yet', () => {
        const chapter = { title, titles: { en: 'Leaf mould' } };

        expect(localizedTitle(chapter, Locale.Dutch)).toEqual({
            locale: Locale.Persian,
            text: title,
        });
        expect(localizedTitle({ title }, Locale.English)).toEqual({
            locale: Locale.Persian,
            text: title,
        });
    });
});

describe('shownParts', () => {
    it('gives the title of every part and chapter in the language of the page', () => {
        const english = 'Soil and water';
        const named = { title: 'خاک و آب', titles: { en: english } };
        const parts = [
            {
                ...named,
                chapters: [{ isWritten: true, title: 'خاک برگ' }],
            },
        ];
        const looseChapters = [{ ...named, isWritten: false, partsBefore: 1 }];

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
