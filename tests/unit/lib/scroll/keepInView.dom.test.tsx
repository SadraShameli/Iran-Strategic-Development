import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepInView, onceMoved } from '~/lib/scroll/keepInView';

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

    it('notices a shift that comes after it scrolled', () => {
        const wanted = 100;
        let top = 600;
        target.getBoundingClientRect = () => new DOMRect(0, top, 10, 10);
        target.scrollIntoView = () => {
            top = wanted;
        };

        keepInView(scroller, target);
        vi.advanceTimersToNextFrame();
        top = 340;
        for (let frame = 0; frame < 20; frame += 1)
            vi.advanceTimersToNextFrame();

        expect(top).toBe(wanted);
    });

    it('lets the reader take over as soon as they scroll', () => {
        tops = [600, 500, 400, 300, 200, 100];

        keepInView(scroller, target);
        scroller.dispatchEvent(new WheelEvent('wheel'));
        for (let frame = 0; frame < 20; frame += 1)
            vi.advanceTimersToNextFrame();

        expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });

    it('tells once when the target is moved away, not when it only shifts along', () => {
        const onMoved = vi.fn();
        let top = 100;
        target.getBoundingClientRect = () => new DOMRect(0, top, 10, 10);
        onceMoved(scroller, target, onMoved);

        scroller.dispatchEvent(new Event('scroll'));
        expect(onMoved).not.toHaveBeenCalled();

        top = -900;
        scroller.dispatchEvent(new Event('scroll'));
        scroller.dispatchEvent(new Event('scroll'));
        expect(onMoved).toHaveBeenCalledTimes(1);
    });

    it('can be stopped by its owner', () => {
        tops = [600, 500, 400, 300, 200, 100];

        const stop = keepInView(scroller, target);
        stop();
        for (let frame = 0; frame < 20; frame += 1)
            vi.advanceTimersToNextFrame();

        expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });

    it('brings the box of a wide table into view after its row', () => {
        const box = document.createElement('div');
        box.dataset.wide = 'true';
        const boxIntoView = vi.fn();
        box.scrollIntoView = boxIntoView;
        scroller.append(box);
        box.append(target);

        keepInView(scroller, target)();

        expect(scrollIntoView).toHaveBeenCalledTimes(1);
        expect(boxIntoView).toHaveBeenCalledTimes(1);
        expect(boxIntoView.mock.invocationCallOrder[0]).toBeGreaterThan(
            scrollIntoView.mock.invocationCallOrder[0] ?? Infinity,
        );
    });
});
