import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ResearchHeading } from '~/lib/book/research/researchLayout';

import { ResearchToc } from '~/components/research/ResearchToc';

import { click, focus, mount, type Mounted, press, textOf } from '../dom';

const VIEWPORT_HEIGHT = 300;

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
            'nav[aria-label="Contents"] li button',
        ),
    ];
}

function stops(): HTMLElement[] {
    return rows().filter((row) => row.tabIndex === 0);
}

describe('ResearchToc', () => {
    let view: Mounted | undefined;
    const scrollTo = vi.fn();

    beforeEach(() => {
        scrollTo.mockReset();
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(
            VIEWPORT_HEIGHT,
        );
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(
            280,
        );
        vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(
            HEADINGS.length * 30,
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
                activeIndex={null}
                headings={HEADINGS}
                onSelect={vi.fn()}
            />,
        );

        expect(textOf(document.body)).toContain('Contents · 2,000');
        expect(rows().length).toBeGreaterThan(5);
        expect(rows().length).toBeLessThan(60);
        expect(textOf(rows()[0])).toBe('بخش 0');
    });

    it('opens a heading when it is clicked', () => {
        const onSelect = vi.fn();
        view = mount(
            <ResearchToc
                activeIndex={null}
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
                activeIndex={null}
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

    it('opens the focused heading with Enter', () => {
        const onSelect = vi.fn();
        view = mount(
            <ResearchToc
                activeIndex={null}
                headings={HEADINGS}
                onSelect={onSelect}
            />,
        );

        rows()[0]?.click();

        expect(onSelect).toHaveBeenCalledWith(HEADINGS[0]);
    });
});

async function settleFrames(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => {
            setTimeout(resolve, 50);
        });
    });
}
