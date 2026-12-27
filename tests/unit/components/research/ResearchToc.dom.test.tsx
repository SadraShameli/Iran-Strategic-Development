import { act, useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    textOf,
} from '~tests/unit/components/dom';

import { ResearchToc } from '~/components/research/ResearchToc';
import type { ResearchHeading } from '~/lib/book/research/researchLayout';

const VIEWPORT_HEIGHT = 300;
const ROW_HEIGHT = 32;

const HEADINGS: ResearchHeading[] = Array.from(
    { length: 2000 },
    (_, index) => ({
        chunk: Math.floor(index / 50),
        level: (index % 3) + 1,
        line: 10 + index * 4,
        text: `بخش ${String(index)}`,
    }),
);

function rows(): HTMLElement[] {
    return [
        ...document.querySelectorAll<HTMLElement>(
            'nav[aria-label="In this document"] li button',
        ),
    ];
}

function stops(): HTMLElement[] {
    return rows().filter((row) => row.tabIndex === 0);
}

function KeyAfterDrawing({ activeIndex }: Readonly<{ activeIndex: number }>) {
    useLayoutEffect(() => {
        if (activeIndex === 0) return;
        document.activeElement?.dispatchEvent(
            new KeyboardEvent('keydown', { bubbles: true, key: 'Home' }),
        );
    }, [activeIndex]);
    return (
        <ResearchToc
            activeIndex={activeIndex}
            headings={HEADINGS}
            onSelect={vi.fn()}
        />
    );
}

describe('ResearchToc', () => {
    let view: Mounted | undefined;
    const scrollTo = vi.fn();

    beforeEach(() => {
        scrollTo.mockReset();
        vi.spyOn(
            HTMLElement.prototype,
            'offsetHeight',
            'get',
        ).mockImplementation(function (this: HTMLElement) {
            return this.tagName === 'LI' ? ROW_HEIGHT : VIEWPORT_HEIGHT;
        });
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(
            280,
        );
        vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(
            HEADINGS.length * ROW_HEIGHT,
        );
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
            VIEWPORT_HEIGHT,
        );
        Element.prototype.scrollTo = function (
            this: Element,
            options?: number | ScrollToOptions,
        ): void {
            if (typeof options === 'object' && options.top !== undefined) {
                this.scrollTop = options.top;
                this.dispatchEvent(new Event('scroll'));
            }
            scrollTo(options);
        };
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.restoreAllMocks();
    });

    it('renders only the headings around the viewport of a long document', () => {
        view = mount(
            <ResearchToc
                activeIndex={0}
                headings={HEADINGS}
                onSelect={vi.fn()}
            />,
        );

        expect(rows().length).toBeGreaterThan(5);
        expect(rows().length).toBeLessThan(60);
        expect(textOf(rows()[0])).toBe('بخش 0');
    });

    it('opens a heading when it is clicked', () => {
        const onSelect = vi.fn();
        view = mount(
            <ResearchToc
                activeIndex={0}
                headings={HEADINGS}
                onSelect={onSelect}
            />,
        );

        click(rows()[2] ?? null);

        expect(onSelect).toHaveBeenCalledWith(HEADINGS[2]);
    });

    it('marks the active heading and scrolls it into view', () => {
        view = mount(
            <ResearchToc
                activeIndex={1500}
                headings={HEADINGS}
                onSelect={vi.fn()}
            />,
        );

        expect(scrollTo).toHaveBeenCalled();
        view.rerender(
            <ResearchToc
                activeIndex={1}
                headings={HEADINGS}
                onSelect={vi.fn()}
            />,
        );

        expect(
            rows().find(
                (row) => row.getAttribute('aria-current') === 'location',
            )?.textContent,
        ).toBe('بخش 1');
    });

    it('is a single tab stop that the arrow, Home and End keys move through', async () => {
        view = mount(
            <ResearchToc
                activeIndex={0}
                headings={HEADINGS}
                onSelect={vi.fn()}
            />,
        );

        expect(stops()).toHaveLength(1);
        focus(stops()[0]);
        press(document.activeElement, 'ArrowDown');
        await settleFrames();

        expect(textOf(document.activeElement)).toBe('بخش 1');
        expect(stops().map((row) => textOf(row))).toEqual(['بخش 1']);

        press(document.activeElement, 'End');
        await settleFrames();

        expect(textOf(document.activeElement)).toBe('بخش 1999');

        press(document.activeElement, 'Home');
        await settleFrames();

        expect(textOf(document.activeElement)).toBe('بخش 0');
    });

    it('keeps the focus when a key follows a drawing at once', async () => {
        view = mount(<KeyAfterDrawing activeIndex={0} />);
        focus(stops()[0]);
        press(document.activeElement, 'End');
        await settleFrames();
        expect(textOf(document.activeElement)).toBe('بخش 1999');

        view.rerender(<KeyAfterDrawing activeIndex={1} />);
        await settleFrames();

        expect(textOf(document.activeElement)).toBe('بخش 0');
    });

    it('keeps the focus with Page Down, and when the list is scrolled away', async () => {
        view = mount(
            <ResearchToc
                activeIndex={0}
                headings={HEADINGS}
                onSelect={vi.fn()}
            />,
        );
        focus(stops()[0]);
        press(document.activeElement, 'PageDown');
        await settleFrames();
        const row = Number(textOf(document.activeElement).slice(4));
        expect(row).toBeGreaterThan(5);

        act(() => {
            document.querySelector('nav')?.scrollTo({
                top: HEADINGS.length * ROW_HEIGHT - VIEWPORT_HEIGHT,
            });
        });
        await settleFrames();
        expect(textOf(rows().at(-1))).toBe('بخش 1999');
        expect(textOf(document.activeElement)).toBe(`بخش ${String(row)}`);

        press(document.activeElement, 'ArrowDown');
        await settleFrames();
        expect(textOf(document.activeElement)).toBe(`بخش ${String(row + 1)}`);
    });

    it('returns to the active heading unless the reader moved the list', async () => {
        const list = (
            <ResearchToc
                activeIndex={0}
                headings={HEADINGS}
                onSelect={vi.fn()}
            />
        );
        view = mount(list);
        const nav = document.querySelector('nav');
        const moveAway = async (): Promise<void> => {
            act(() => {
                nav?.scrollTo({ top: 9000 });
            });
            await settleFrames(400);
        };

        await moveAway();
        expect(nav?.scrollTop).toBe(0);

        act(() => {
            nav?.dispatchEvent(new WheelEvent('wheel'));
        });
        await moveAway();
        expect(nav?.scrollTop).toBe(9000);
    });

    it('opens the focused heading with Enter', () => {
        const onSelect = vi.fn();
        view = mount(
            <ResearchToc
                activeIndex={0}
                headings={HEADINGS}
                onSelect={onSelect}
            />,
        );

        rows()[0]?.click();

        expect(onSelect).toHaveBeenCalledWith(HEADINGS[0]);
    });
});

async function settleFrames(ms = 50): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => {
            setTimeout(resolve, ms);
        });
    });
}
