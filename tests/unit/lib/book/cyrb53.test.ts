import { describe, expect, it } from 'vitest';

import { cyrb53 } from '~/lib/book/cyrb53';

describe('cyrb53', () => {
    it.each([
        ['a', 0, 7_929_297_801_672_961],
        ['b', 0, 8_684_336_938_537_663],
        ['revenge', 0, 4_051_478_007_546_757],
        ['revenue', 0, 8_309_097_637_345_594],
        ['revenue', 1, 8_697_026_808_958_300],
    ])(
        'hashes %j with seed %i to the published reference value',
        (text, seed, expected) => {
            expect(cyrb53(text, seed)).toBe(expected);
        },
    );

    it('returns a safe integer for long Persian text', () => {
        const hash = cyrb53('نظام آموزشی '.repeat(10_000));

        expect(Number.isSafeInteger(hash)).toBe(true);
        expect(hash).toBeGreaterThanOrEqual(0);
    });

    it('is deterministic and depends on the seed', () => {
        expect(cyrb53('فصل ششم')).toBe(cyrb53('فصل ششم'));
        expect(cyrb53('فصل ششم', 1)).not.toBe(cyrb53('فصل ششم'));
    });
});
