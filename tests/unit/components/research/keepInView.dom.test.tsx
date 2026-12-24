import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepInView } from '~/components/research/keepInView';

describe('keepInView', () => {
    let scroller: HTMLDivElement;
    let target: HTMLParagraphElement;
    let tops: number[];
    const scrollIntoView = vi.fn();

    beforeEach(() => {
        vi.useFakeTimers({
            toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
        });
        scroller = document.createElement('div');
        target = document.createElement('p');
        scroller.append(target);
        document.body.append(scroller);
        tops = [];
        scrollIntoView.mockReset();
        target.scrollIntoView = scrollIntoView;
        target.getBoundingClientRect = () =>
            new DOMRect(0, tops.shift() ?? 100, 10, 10);
    });

    afterEach(() => {
        vi.useRealTimers();
        document.body.replaceChildren();
    });

    it('scrolls again while the content above settles, then stops', () => {
        tops = [600, 420, 180, 100, 100, 100, 100];

        keepInView(scroller, target);
        for (let frame = 0; frame < 20; frame += 1)
            vi.advanceTimersToNextFrame();

        const calls = scrollIntoView.mock.calls.length;
        expect(calls).toBeGreaterThanOrEqual(4);
        expect(calls).toBeLessThan(10);
    });

    it('lets the reader take over as soon as they scroll', () => {
        tops = [600, 500, 400, 300, 200, 100];

        keepInView(scroller, target);
        scroller.dispatchEvent(new WheelEvent('wheel'));
        for (let frame = 0; frame < 20; frame += 1)
            vi.advanceTimersToNextFrame();

        expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });

    it('can be stopped by its owner', () => {
        tops = [600, 500, 400, 300, 200, 100];

        const stop = keepInView(scroller, target);
        stop();
        for (let frame = 0; frame < 20; frame += 1)
            vi.advanceTimersToNextFrame();

        expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });
});
