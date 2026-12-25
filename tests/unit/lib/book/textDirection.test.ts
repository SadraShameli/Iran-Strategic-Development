import { describe, expect, it } from 'vitest';

import { textDirection } from '~/lib/book/textDirection';

describe('textDirection', () => {
    it('reads Persian from right to left, also when it starts with a Latin code', () => {
        expect(textDirection('TULIP-7 گل سرخ را آب بده.')).toBe('rtl');
        expect(textDirection('گل rose زرد کنار garden bench خشک شد')).toBe(
            'rtl',
        );
    });

    it('reads English and formulas from left to right', () => {
        expect(textDirection('12 roses need water.')).toBe('ltr');
        expect(textDirection('= WATER_THE_ROSES')).toBe('ltr');
        expect(
            textDirection(
                'The tulip باغچه grows beside seven old rose bushes.',
            ),
        ).toBe('ltr');
    });

    it('does not count web addresses', () => {
        expect(
            textDirection('[منبع](https://example.com/a/long/garden/path)'),
        ).toBe('rtl');
        expect(textDirection('منبع: https://example.com/garden')).toBe('rtl');
    });

    it('has no direction for signs and numbers', () => {
        expect(textDirection('۱۲ + 3 =')).toBeNull();
    });
});
