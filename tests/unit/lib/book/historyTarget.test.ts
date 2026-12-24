import { describe, expect, it } from 'vitest';

import { historyState, historyTarget } from '~/lib/book/historyTarget';

describe('historyTarget', () => {
    it('reads the book position stored in a history entry', () => {
        expect(
            historyTarget({
                __NA: true,
                bookTarget: { page: 30, top: 120 },
            }),
        ).toEqual({ page: 30, top: 120 });
        expect(historyTarget({ bookTarget: { page: 4 } })).toEqual({ page: 4 });
    });

    it('ignores entries without a valid book position', () => {
        expect(historyTarget(null)).toBeNull();
        expect(historyTarget({ __NA: true })).toBeNull();
        expect(historyTarget({ bookTarget: { page: 0 } })).toBeNull();
        expect(historyTarget({ bookTarget: { page: 'x' } })).toBeNull();
    });
});

describe('historyState', () => {
    it('stores a position, or nothing', () => {
        expect(historyState({ page: 3, top: 9 })).toEqual({
            bookTarget: { page: 3, top: 9 },
        });
        expect(historyState(null)).toBeNull();
    });

    it('round-trips through historyTarget', () => {
        const target = { page: 12, top: 40 };

        expect(historyTarget(historyState(target))).toEqual(target);
    });
});
