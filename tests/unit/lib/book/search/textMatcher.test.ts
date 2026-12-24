import { describe, expect, it } from 'vitest';

import { textMatcher } from '~/lib/book/search/textMatcher';

describe('textMatcher', () => {
    it.each(['', ' '.repeat(3), '\n\t'])(
        'has nothing to match for %j',
        (query) => {
            expect(textMatcher(query)).toBeNull();
        },
    );

    it('finds part of a word, whatever the spelling or the space around the query', () => {
        const isMatch = textMatcher('  كتاب ');

        expect(
            ['کتابخانه', 'این کتاب', 'كتاب', 'گلدان'].map((text) =>
                isMatch?.(text),
            ),
        ).toEqual([true, true, true, false]);
    });

    it('gives the same answer every time it is asked', () => {
        const isMatch = textMatcher('گل');

        expect(
            Array.from({ length: 4 }, () => isMatch?.('گلدان و گلاب')),
        ).toEqual([true, true, true, true]);
        expect(isMatch?.('خاک')).toBe(false);
        expect(isMatch?.('گل')).toBe(true);
    });

    it('takes the characters of a query literally', () => {
        const isMatch = textMatcher('a.c');

        expect([isMatch?.('a.c'), isMatch?.('abc')]).toEqual([true, false]);
    });
});
