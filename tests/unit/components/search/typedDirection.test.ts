import { describe, expect, it } from 'vitest';

import { typedDirection } from '~/components/search/typedDirection';

describe('typedDirection', () => {
    it('follows the first letter that is typed', () => {
        expect(typedDirection('باغ')).toBe('auto');
        expect(typedDirection('12 trees')).toBe('auto');
    });

    it('keeps the direction of the page without a letter', () => {
        expect(typedDirection('')).toBeUndefined();
        expect(typedDirection('412')).toBeUndefined();
        expect(typedDirection('۴۱۲ - ')).toBeUndefined();
    });
});
