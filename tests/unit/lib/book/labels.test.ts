import { describe, expect, it } from 'vitest';

import { HALF_SPACE } from '~/lib/book/characters';
import {
    chapterLabel,
    entryName,
    parsePersianOrdinal,
    partLabel,
    PERSIAN_ORDINAL_PATTERN,
    PERSIAN_ORDINALS,
    persianOrdinal,
    searchedNames,
} from '~/lib/book/labels';
import { isolated } from '~/lib/i18n/bidi';

describe('parsePersianOrdinal', () => {
    it('maps every listed ordinal to its position, starting at one', () => {
        for (const [index, word] of PERSIAN_ORDINALS.entries()) {
            expect(parsePersianOrdinal(word)).toBe(index + 1);
        }
    });

    it.each([
        ['نخست', 1],
        ['اول', 1],
        ['ششم', 6],
        ['دوازدهم', 12],
        ['هجدهم', 18],
        ['هیجدهم', 18],
        ['بیستم', 20],
    ])('reads %s as %i', (word, expected) => {
        expect(parsePersianOrdinal(word)).toBe(expected);
    });

    it.each(['', 'فصل', 'ششمین', '6'])('returns null for %j', (word) => {
        expect(parsePersianOrdinal(word)).toBeNull();
    });
});

describe('PERSIAN_ORDINAL_PATTERN', () => {
    it('matches whole ordinal words, including both spellings of the first', () => {
        const pattern = new RegExp(`^(?:${PERSIAN_ORDINAL_PATTERN})$`, 'u');

        for (const word of [...PERSIAN_ORDINALS, 'اول', 'هیجدهم']) {
            expect(pattern.test(word)).toBe(true);
        }
        expect(pattern.test('فصل')).toBe(false);
    });

    it('prefers the longest ordinal when one could be read as a prefix', () => {
        const match = new RegExp(`(?:${PERSIAN_ORDINAL_PATTERN})`, 'u').exec(
            'دوازدهم',
        );

        expect(match?.[0]).toBe('دوازدهم');
    });
});

describe('persianOrdinal', () => {
    it('is the inverse of parsePersianOrdinal for every listed ordinal', () => {
        for (let number = 1; number <= PERSIAN_ORDINALS.length; number++) {
            expect(parsePersianOrdinal(persianOrdinal(number))).toBe(number);
        }
    });

    it('uses «نخست» for the first, as the manuscript does', () => {
        expect(persianOrdinal(1)).toBe('نخست');
        expect(persianOrdinal(6)).toBe('ششم');
    });

    it('names chapter zero «صفر»', () => {
        expect(persianOrdinal(0)).toBe('صفر');
    });

    it.each([
        [3, 'سوم'],
        [21, `بیست${HALF_SPACE}ویکم`],
        [23, `بیست${HALF_SPACE}وسوم`],
        [30, `سی${HALF_SPACE}ام`],
        [31, `سی${HALF_SPACE}ویکم`],
        [39, `سی${HALF_SPACE}ونهم`],
        [40, 'چهلم'],
        [44, `چهل${HALF_SPACE}وچهارم`],
        [50, 'پنجاهم'],
        [99, `نود${HALF_SPACE}ونهم`],
        [100, 'صدم'],
        [101, 'صد و یکم'],
        [111, 'صد و یازدهم'],
        [120, 'صد و بیستم'],
        [123, `صد و بیست${HALF_SPACE}وسوم`],
        [130, `صد و سی${HALF_SPACE}ام`],
        [200, 'دویستم'],
        [300, 'سیصدم'],
        [999, `نهصد و نود${HALF_SPACE}ونهم`],
        [1000, 'هزارم'],
        [1001, 'هزار و یکم'],
        [1100, 'هزار و صدم'],
        [1234, `هزار و دویست و سی${HALF_SPACE}وچهارم`],
        [2000, 'دو هزارم'],
        [3003, 'سه هزار و سوم'],
        [13_000, 'سیزده هزارم'],
        [100_023, `صد هزار و بیست${HALF_SPACE}وسوم`],
        [1_000_000, 'یک میلیونم'],
        [2_500_000, 'دو میلیون و پانصد هزارم'],
    ])('writes %i as %s', (number, ordinal) => {
        expect(persianOrdinal(number)).toBe(ordinal);
    });

    it('gives every number up to ten thousand its own ordinal', () => {
        const ordinals = Array.from({ length: 10_001 }, (_, number) =>
            persianOrdinal(number),
        );

        expect(new Set(ordinals).size).toBe(ordinals.length);
    });

    it.each([-1, 1.5, NaN])('rejects %s', (number) => {
        expect(() => persianOrdinal(number)).toThrow(RangeError);
    });
});

describe('partLabel and chapterLabel', () => {
    it('name parts and chapters by their position', () => {
        expect(partLabel(1)).toBe('بخش نخست');
        expect(partLabel(2)).toBe('بخش دوم');
        expect(chapterLabel(0)).toBe('فصل صفر');
        expect(chapterLabel(6)).toBe('فصل ششم');
        expect(chapterLabel(39)).toBe(`فصل سی${HALF_SPACE}ونهم`);
        expect(chapterLabel(150)).toBe('فصل صد و پنجاهم');
        expect(partLabel(8)).toBe('بخش هشتم');
        expect(partLabel(12)).toBe('بخش دوازدهم');
    });
});

describe('entryName', () => {
    it('joins the label and the title', () => {
        expect(entryName({ label: 'فصل ششم', title: 'خاک' })).toBe(
            'فصل ششم: خاک',
        );
        expect(entryName({ label: 'Chapter 6', title: 'Soil' })).toBe(
            'Chapter 6: Soil',
        );
        expect(entryName({ label: 'فصل ششم', title: '' })).toBe('فصل ششم');
    });

    it('keeps two languages in one name apart', () => {
        expect(entryName({ label: 'Chapter 6', title: 'خاک' })).toBe(
            `${isolated('Chapter 6')}: ${isolated('خاک')}`,
        );
    });
});

describe('searchedNames', () => {
    it('has the shown name and the Persian one', () => {
        expect(
            searchedNames({
                label: 'Chapter 6',
                labels: { fa: 'فصل ششم' },
                title: 'Soil',
                titles: { en: 'Soil', fa: 'خاک' },
            }),
        ).toEqual(['Chapter 6: Soil', 'فصل ششم: خاک']);
    });
});
