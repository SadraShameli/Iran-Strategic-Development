import { describe, expect, it } from 'vitest';

import { ViewMode } from '~/components/book/viewer/types';
import { isViewMode } from '~/components/book/viewer/viewMode';

describe('isViewMode', () => {
    it.each(Object.values(ViewMode))('accepts %j', (mode) => {
        expect(isViewMode(mode)).toBe(true);
    });

    it.each(['', 'scroll', 'SPREAD'])('rejects %j', (value) => {
        expect(isViewMode(value)).toBe(false);
    });
});
