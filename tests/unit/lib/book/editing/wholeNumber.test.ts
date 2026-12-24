import { describe, expect, it } from 'vitest';

import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';

describe('parseWholeNumber', () => {
    it.each([
        ['0', 0],
        [' 12 ', 12],
        ['۳۷', 37],
        ['٤٢', 42],
    ])('reads %j as %d', (text, value) => {
        expect(parseWholeNumber(text)).toBe(value);
    });

    it.each([null, '', '-1', '1.5', '۱x', 'x'])('rejects %j', (text) => {
        expect(parseWholeNumber(text)).toBeNull();
    });
});
