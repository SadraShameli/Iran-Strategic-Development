import { afterEach, describe, expect, it } from 'vitest';

import {
    historyState,
    historyTarget,
    rememberedPlace,
    rememberPlace,
    replaceAddress,
} from '~/lib/history/historyEntry';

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

describe('replaceAddress', () => {
    const PLACE = { count: 3, key: 'line-40', offset: 6 };

    afterEach(() => {
        history.replaceState(null, '', '/');
    });

    it('keeps the places of the other lists and drops the one that changed', () => {
        rememberPlace('reader', PLACE);
        rememberPlace('documents', PLACE);

        replaceAddress('/research?q=garden', { forget: 'documents' });

        expect(location.search).toBe('?q=garden');
        expect(rememberedPlace('reader')).toEqual(PLACE);
        expect(rememberedPlace('documents')).toBeNull();
    });

    it('keeps the page of the book', () => {
        history.replaceState(historyState({ page: 7 }), '');

        replaceAddress('/book?page=7');

        expect(historyTarget(history.state)).toEqual({ page: 7 });
    });

    it('leaves the fields of the router to the router', () => {
        history.replaceState({ __NA: true }, '');
        rememberPlace('reader', PLACE);
        expect(history.state).toMatchObject({ __NA: true });

        replaceAddress('/research');
        expect(history.state).toEqual({ places: { reader: PLACE } });

        replaceAddress('/research', { forget: 'reader' });
        expect(history.state).toBeNull();
    });
});
