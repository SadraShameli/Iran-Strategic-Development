import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { holdPlace, type PlaceHold } from '~/lib/scroll/holdPlace';

const WIDE = 720;
const NARROW = 360;

describe('holdPlace', () => {
    let scroller: HTMLDivElement;
    let line: HTMLParagraphElement;
    let hold: PlaceHold;
    let resize: () => void;
    let page: { height: number; top: number; width: number };

    beforeEach(() => {
        page = { height: 100, top: 520, width: WIDE };
        vi.stubGlobal(
            'ResizeObserver',
            class {
                readonly disconnect = vi.fn();
                readonly observe = vi.fn();
                constructor(update: () => void) {
                    resize = update;
                }
            },
        );
        scroller = document.createElement('div');
        line = document.createElement('p');
        scroller.append(line);
        document.body.append(scroller);
        Object.defineProperty(scroller, 'clientWidth', {
            get: () => page.width,
        });
        scroller.getBoundingClientRect = () => new DOMRect(0, 0, 10, 600);
        line.getBoundingClientRect = () =>
            new DOMRect(0, page.top - scroller.scrollTop, 10, page.height);
        hold = holdPlace(scroller, [scroller], () => line);
    });

    afterEach(() => {
        hold.stop();
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    function scrollTo(top: number): void {
        scroller.scrollTop = top;
        scroller.dispatchEvent(new Event('scroll'));
    }

    it('returns to the first line in sight when the text gets another width', () => {
        scrollTo(500);

        page = { height: 100, top: 900, width: NARROW };
        resize();
        expect(scroller.scrollTop).toBe(880);

        page = { height: 100, top: 520, width: WIDE };
        resize();
        expect(scroller.scrollTop).toBe(500);
    });

    it('keeps the part of a long paragraph that was read', () => {
        page.top = 450;
        scrollTo(500);

        page = { height: 200, top: 900, width: NARROW };
        resize();

        expect(scroller.scrollTop).toBe(1000);
    });

    it('takes no new place from a scroll that arrives in the new width', () => {
        scrollTo(500);

        page = { height: 100, top: 900, width: NARROW };
        scroller.dispatchEvent(new Event('scroll'));
        resize();

        expect(scroller.scrollTop).toBe(880);
    });

    it('follows the reader who scrolls after the change', () => {
        scrollTo(500);
        page = { height: 100, top: 900, width: NARROW };
        resize();

        scrollTo(860);
        page = { height: 100, top: 520, width: WIDE };
        resize();

        expect(scroller.scrollTop).toBe(480);
    });

    it('holds a place that was reached without a scroll event', () => {
        scroller.scrollTop = 500;
        hold.remember();

        page = { height: 100, top: 900, width: NARROW };
        resize();

        expect(scroller.scrollTop).toBe(880);
    });

    it('stays at the line when text above it grows before the scroll is told', () => {
        scrollTo(500);

        page.top = 820;
        hold.keep();
        scroller.dispatchEvent(new Event('scroll'));
        resize();
        expect(scroller.scrollTop).toBe(800);

        scrollTo(1000);
        page.top = 920;
        hold.keep();
        expect(scroller.scrollTop).toBe(1100);
    });

    it('starts from where the reader is now when that was not told yet', () => {
        scrollTo(500);
        scroller.scrollTop = 510;

        hold.refresh();
        page.top = 820;
        hold.keep();

        expect(scroller.scrollTop).toBe(810);
    });

    it('stays at the top of the text', () => {
        scrollTo(500);
        scrollTo(0);

        page = { height: 100, top: 560, width: NARROW };
        resize();

        expect(scroller.scrollTop).toBe(0);
    });

    it('changes nothing when the browser already held the place', () => {
        scrollTo(500);

        page = { height: 100, top: 900, width: NARROW };
        scroller.scrollTop = 880;
        resize();

        expect(scroller.scrollTop).toBe(880);
    });
});
