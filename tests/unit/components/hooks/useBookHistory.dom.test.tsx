import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import type { ViewerTarget } from '~/components/book/viewer/types';

import { type BookHistoryViewer, useBookHistory } from '~/hooks/useBookHistory';

class FakeViewer implements BookHistoryViewer {
    #jump: ((from: ViewerTarget) => void) | null = null;
    here: ViewerTarget = { page: 4, top: 10 };
    readonly shown: ViewerTarget[] = [];

    jump(to: ViewerTarget): void {
        const from = this.here;
        this.here = to;
        act(() => {
            this.#jump?.(from);
        });
    }

    location(): ViewerTarget {
        return this.here;
    }

    onJump(listener: (from: ViewerTarget) => void): () => void {
        this.#jump = listener;
        return () => {
            this.#jump = null;
        };
    }

    show(target: ViewerTarget): void {
        this.shown.push(target);
        this.here = target;
    }
}

const SAVE_DELAY_MS = 300;

function Probe({
    isReady,
    viewer,
}: Readonly<{ isReady: boolean; viewer: BookHistoryViewer | null }>) {
    const scrollRef = useBookHistory(viewer, isReady);
    return <div data-testid="scroller" ref={scrollRef} />;
}

describe('useBookHistory', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        vi.useFakeTimers();
        globalThis.history.replaceState(null, '', '/book?page=4');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    function render(viewer: BookHistoryViewer, isReady = true): Mounted {
        const mounted = mount(<Probe isReady={isReady} viewer={viewer} />);
        view = mounted;
        return mounted;
    }

    it('turns a jump into a history entry and keeps where it started', () => {
        const viewer = new FakeViewer();
        render(viewer);
        const push = vi.spyOn(globalThis.history, 'pushState');
        const replace = vi.spyOn(globalThis.history, 'replaceState');

        viewer.jump({ page: 30, top: 80 });

        expect(replace).toHaveBeenLastCalledWith(
            { bookTarget: { page: 4, top: 10 } },
            '',
            '/book?page=4',
        );
        expect(push).toHaveBeenLastCalledWith(
            { bookTarget: { page: 30, top: 80 } },
            '',
            '/book?page=30',
        );
    });

    it('shows the exact place of an entry the browser goes back to', () => {
        const viewer = new FakeViewer();
        render(viewer);

        act(() => {
            globalThis.dispatchEvent(
                new PopStateEvent('popstate', {
                    state: { bookTarget: { page: 4, top: 10 } },
                }),
            );
        });

        expect(viewer.shown).toEqual([{ page: 4, top: 10 }]);
    });

    it('shows the page of an entry that has no stored place', () => {
        const viewer = new FakeViewer();
        render(viewer);
        globalThis.history.replaceState(null, '', '/book?page=12');

        act(() => {
            globalThis.dispatchEvent(new PopStateEvent('popstate'));
        });

        expect(viewer.shown).toEqual([{ page: 12 }]);
    });

    it('saves the reading place on the current entry after scrolling stops', () => {
        const viewer = new FakeViewer();
        const mounted = render(viewer);
        viewer.here = { page: 5, top: 300 };

        mounted.container
            .querySelector('[data-testid="scroller"]')
            ?.dispatchEvent(new Event('scroll'));
        act(() => {
            vi.advanceTimersByTime(SAVE_DELAY_MS);
        });

        expect(globalThis.history.state).toEqual({
            bookTarget: { page: 5, top: 300 },
        });
    });

    it('returns to the saved place once the book is ready', () => {
        globalThis.history.replaceState(
            { bookTarget: { page: 4, top: 222 } },
            '',
            '/book?page=4',
        );
        const viewer = new FakeViewer();

        const mounted = render(viewer, false);
        expect(viewer.shown).toEqual([]);
        mounted.rerender(<Probe isReady viewer={viewer} />);

        expect(viewer.shown).toEqual([{ page: 4, top: 222 }]);
    });

    it('returns to the saved place again in the viewer of a next visit', () => {
        globalThis.history.replaceState(
            { bookTarget: { page: 4, top: 222 } },
            '',
            '/book?page=4',
        );
        const mounted = render(new FakeViewer());
        const next = new FakeViewer();

        mounted.rerender(<Probe isReady={false} viewer={null} />);
        mounted.rerender(<Probe isReady={false} viewer={next} />);
        mounted.rerender(<Probe isReady viewer={next} />);

        expect(next.shown).toEqual([{ page: 4, top: 222 }]);
    });

    it('leaves the other page alone when the browser goes back to it', () => {
        const viewer = new FakeViewer();
        const mounted = render(viewer);
        mounted.container
            .querySelector('[data-testid="scroller"]')
            ?.dispatchEvent(new Event('scroll'));
        const kept = { places: { 'book-search': 'kept' } };
        globalThis.history.replaceState(kept, '', '/search?q=soil&page=2');

        act(() => {
            globalThis.dispatchEvent(new PopStateEvent('popstate'));
            vi.advanceTimersByTime(SAVE_DELAY_MS);
        });

        expect(viewer.shown).toEqual([]);
        expect(globalThis.history.state).toEqual(kept);
    });
});
