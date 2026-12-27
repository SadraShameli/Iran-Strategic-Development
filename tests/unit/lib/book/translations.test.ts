import { describe, expect, it } from 'vitest';

import {
    givenTranslations,
    isSameTranslations,
    ownLabel,
    ownTitle,
} from '~/lib/book/translations';

describe('givenTranslations', () => {
    it('keeps what was typed, English first, and nothing that is empty', () => {
        const given = givenTranslations({
            en: ' Soil ',
            fa: 'خاک',
            nl: 'Grond',
        });

        expect(Object.entries(given ?? {})).toEqual([
            ['en', 'Soil'],
            ['nl', 'Grond'],
        ]);
        expect(givenTranslations({ en: 'Soil', nl: '  ' })).toEqual({
            en: 'Soil',
        });
    });

    it.each([undefined, {}, { en: '', nl: ' ' }, { fa: 'خاک' }])(
        'finds no translation in %j',
        (translations) => {
            expect(givenTranslations(translations)).toBeUndefined();
        },
    );
});

describe('isSameTranslations', () => {
    it('takes a missing translation and an empty one for the same', () => {
        expect(isSameTranslations(undefined, { en: '' })).toBe(true);
        expect(isSameTranslations({ en: 'Soil' }, { en: 'Soil' })).toBe(true);
        expect(isSameTranslations({ en: 'Soil' }, undefined)).toBe(false);
        expect(isSameTranslations({ nl: 'Grond' }, { nl: 'Aarde' })).toBe(
            false,
        );
    });
});

describe('the names in the book itself', () => {
    it('are the Persian ones, also where a translation is shown', () => {
        const shown = {
            label: 'Chapter 6',
            labels: { fa: 'فصل ششم' },
            title: 'Soil',
            titles: { en: 'Soil', fa: 'خاک' },
        };

        expect(ownLabel(shown)).toBe('فصل ششم');
        expect(ownTitle(shown)).toBe('خاک');
        expect(ownLabel({ label: 'فصل ششم' })).toBe('فصل ششم');
        expect(ownTitle({ title: 'خاک', titles: { en: 'Soil' } })).toBe('خاک');
    });
});
