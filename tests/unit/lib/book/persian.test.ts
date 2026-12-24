import { describe, expect, it } from 'vitest';

import {
    foldArabicLetters,
    toAsciiDigits,
    toPersianDigits,
} from '~/lib/book/persian';

describe('foldArabicLetters', () => {
    it('turns Arabic yeh and kaf into the Persian letters', () => {
        expect(foldArabicLetters('كتاب علمي')).toBe('کتاب علمی');
    });

    it('leaves Persian text unchanged', () => {
        expect(foldArabicLetters('کتاب علمی')).toBe('کتاب علمی');
    });
});

describe('toAsciiDigits', () => {
    it('converts Persian and Arabic-Indic digits', () => {
        expect(toAsciiDigits('خوشه ۱۲ و ٣٤ و 56')).toBe('خوشه 12 و 34 و 56');
    });
});

describe('toPersianDigits', () => {
    it('writes numbers and digit strings with Persian digits', () => {
        expect(toPersianDigits(1450)).toBe('۱۴۵۰');
        expect(toPersianDigits('37-58')).toBe('۳۷-۵۸');
    });
});
