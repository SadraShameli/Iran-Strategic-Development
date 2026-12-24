import { describe, expect, it } from 'vitest';

import { compareText } from '~/lib/book/compareText';

describe('compareText', () => {
    it('orders by code unit, independent of the locale', () => {
        expect(['b', 'A', ' خوشه', 'a'].toSorted(compareText)).toEqual([
            ' خوشه',
            'A',
            'a',
            'b',
        ]);
    });

    it('returns zero for equal text', () => {
        expect(compareText('فصل', 'فصل')).toBe(0);
    });
});
