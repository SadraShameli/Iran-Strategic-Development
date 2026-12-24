import { describe, expect, it } from 'vitest';

import { HALF_SPACE } from '~/lib/book/characters';
import { referencesIn } from '~/lib/book/references';
import { EntryKind } from '~/lib/book/snapshot';

describe('referencesIn', () => {
    it('finds chapter and part mentions written with any ordinal or with digits', () => {
        expect(
            referencesIn(
                `چنان‌که فصل هفتم نشان می‌دهد، بخش دوم و فصل سی${HALF_SPACE}ونهم و فصل ۱۲ و فصل صد و یکم.`,
            ).map(({ kind, number, text }) => [kind, number, text]),
        ).toEqual([
            [EntryKind.Chapter, 7, 'فصل هفتم'],
            [EntryKind.Part, 2, 'بخش دوم'],
            [EntryKind.Chapter, 39, `فصل سی${HALF_SPACE}ونهم`],
            [EntryKind.Chapter, 12, 'فصل ۱۲'],
            [EntryKind.Chapter, 101, 'فصل صد و یکم'],
        ]);
    });

    it('reads the other spellings of the first and of chapter zero', () => {
        expect(
            referencesIn('فصل اول، فصل یکم و فصل صفر').map(
                ({ number }) => number,
            ),
        ).toEqual([1, 1, 0]);
    });

    it('ignores words that only look like a reference', () => {
        expect(
            referencesIn(
                `فصل${HALF_SPACE}ها، بخش${HALF_SPACE}های کتاب، این فصل و فصلی دیگر`,
            ),
        ).toEqual([]);
    });

    it('reads a section number such as «بخش ۱-۴» as no part, but keeps where a range of chapters starts', () => {
        expect(
            referencesIn(
                'بخش ۱-۴ و بخش ۱۲-۳ و فصل 2–5 و بخش ۳—۱، اما بخش ۲ و فصل ۳.',
            ).map(({ number, text }) => [number, text]),
        ).toEqual([
            [2, 'فصل ۲'],
            [2, 'بخش ۲'],
            [3, 'فصل ۳'],
        ]);
    });

    it('tells where a mention starts', () => {
        expect(referencesIn(`فصل۶ - پشت${HALF_SPACE}بام`)).toMatchObject([
            { index: 0, number: 6, text: 'فصل ۶' },
        ]);
    });
});
