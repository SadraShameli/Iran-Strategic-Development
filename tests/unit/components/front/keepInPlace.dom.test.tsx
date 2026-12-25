import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepInPlace } from '~/components/front/keepInPlace';

const FRAME_MS = 40;

describe('a tapped title', () => {
    const page = { now: 0, shift: 0, top: 250 };
    let frames: FrameRequestCallback[] = [];
    let title: HTMLElement;

    function run(milliseconds: number): void {
        const end = page.now + milliseconds;
        while (page.now < end) {
            page.now += FRAME_MS;
            for (const frame of frames.splice(0)) frame(page.now);
        }
    }

    beforeEach(() => {
        Object.assign(page, { now: 0, shift: 0, top: 250 });
        frames = [];
        title = document.createElement('button');
        vi.spyOn(title, 'getBoundingClientRect').mockImplementation(
            () => new DOMRect(0, page.top - page.shift, 100, 40),
        );
        vi.spyOn(performance, 'now').mockImplementation(() => page.now);
        vi.stubGlobal(
            'requestAnimationFrame',
            (frame: FrameRequestCallback) => {
                frames.push(frame);
                return frames.length;
            },
        );
        vi.stubGlobal('scrollBy', ({ top = 0 }: ScrollToOptions) => {
            page.shift += top;
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('stays where it was while the part above it closes', () => {
        keepInPlace(title);
        for (const top of [200, 80, -46]) {
            page.top = top;
            run(FRAME_MS);
            expect(title.getBoundingClientRect().top).toBe(250);
        }
        run(1000);
        expect(frames).toHaveLength(0);
    });

    it('lets go when the reader scrolls', () => {
        keepInPlace(title);
        dispatchEvent(new Event('wheel'));
        page.top = 100;
        run(200);
        expect(page.shift).toBe(0);
    });
});
