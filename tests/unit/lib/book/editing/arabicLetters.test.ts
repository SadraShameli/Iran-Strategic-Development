import { describe, expect, it } from 'vitest';

import {
    arabicLetterEdits,
    hasArabicLetters,
} from '~/lib/book/editing/arabicLetters';

describe('arabicLetterEdits', () => {
    it('replaces each Arabic ي and ك with the Persian letter in place', () => {
        expect(arabicLetterEdits('كتاب ي')).toEqual([
            { from: 0, insert: 'ک', to: 1 },
            { from: 5, insert: 'ی', to: 6 },
        ]);
    });

    it('finds nothing to fix in Persian text', () => {
        expect(arabicLetterEdits('کتاب‌های ایرانی')).toEqual([]);
        expect(hasArabicLetters('کتاب‌های ایرانی')).toBe(false);
        expect(hasArabicLetters('ايران')).toBe(true);
    });
});
