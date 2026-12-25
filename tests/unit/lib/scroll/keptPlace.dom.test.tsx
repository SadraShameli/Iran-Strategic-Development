import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Place } from '~/lib/history/historyEntry';

import {
    KeptPlace,
    keptPlace,
    placeIn,
    watchPlace,
} from '~/lib/scroll/keptPlace';

const PLACE: Place = { count: 3, key: 'b', offset: -4 };

function item(key: string, top: number): HTMLElement {
    const element = document.createElement('p');
    element.dataset.row = key;
    element.getBoundingClientRect = () => new DOMRect(0, top, 10, 20);
    return element;
}

describe('keptPlace', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        history.replaceState({ __NA: true }, '');
    });

    afterEach(() => {
        vi.useRealTimers();
        history.replaceState(null, '');
    });

    it('finds the first item in sight and how far it is scrolled', () => {
        const scroller = document.createElement('div');
        scroller.getBoundingClientRect = () => new DOMRect(0, 100, 10, 200);

        expect(
            placeIn(
                scroller,
                [item('a', 70), item('b', 96), item('c', 116)],
                'data-row',
            ),
        ).toEqual(PLACE);
        expect(placeIn(scroller, [], 'data-row')).toBeNull();
    });

    it('writes the place to the history entry once scrolling pauses', () => {
        const scroller = document.createElement('div');
        const stop = watchPlace(KeptPlace.Reader, scroller, () => PLACE);
        expect(keptPlace(KeptPlace.Reader)).toBeNull();

        scroller.dispatchEvent(new Event('scroll'));
        expect(keptPlace(KeptPlace.Reader)).toBeNull();
        vi.advanceTimersByTime(200);

        expect(keptPlace(KeptPlace.Reader)).toEqual(PLACE);
        expect(keptPlace(KeptPlace.Documents)).toBeNull();
        expect(history.state).toMatchObject({ __NA: true });
        stop();
    });

    it('saves nothing after the page was left', () => {
        const scroller = document.createElement('div');
        const stop = watchPlace(KeptPlace.Reader, scroller, () => PLACE);
        scroller.dispatchEvent(new Event('scroll'));
        stop();
        vi.advanceTimersByTime(200);

        expect(keptPlace(KeptPlace.Reader)).toBeNull();
    });
});
