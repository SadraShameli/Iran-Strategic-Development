'use client';

import { type RefObject, useCallback, useEffect, useState } from 'react';

import type { ResearchLayout } from '~/lib/book/research/researchLayout';

import { visibleTop } from '~/lib/scroll/keepInView';
import { readingLine } from '~/lib/scroll/readingLine';

const BEFORE_FIRST = -1;

export interface ReadHeading {
    readonly find: () => number;
    readonly index: number;
}

export function chunkAt(scroller: HTMLElement, y: number): HTMLElement | null {
    const chunks = [...scroller.querySelectorAll<HTMLElement>('[data-chunk]')];
    return (
        chunks.findLast((chunk) => chunk.getBoundingClientRect().top <= y) ??
        chunks[0] ??
        null
    );
}

export function useReadHeading(
    scrollerRef: RefObject<HTMLDivElement | null>,
    elementsRef: RefObject<Map<number, HTMLElement>>,
    layout: ResearchLayout,
    drawn: ReadonlySet<number>,
): ReadHeading {
    const [index, setIndex] = useState(BEFORE_FIRST);
    const find = useCallback(() => {
        const box = scrollerRef.current;
        if (!box) return BEFORE_FIRST;
        const line = visibleTop(box) + readingLine(box);
        const chunk = Number(chunkAt(box, line)?.dataset.chunk ?? 0);
        const first = layout.headings.findIndex(
            (heading) => heading.chunk >= chunk,
        );
        if (first === -1) return layout.headings.length - 1;
        let found = first - 1;
        for (
            let next = first;
            layout.headings[next]?.chunk === chunk;
            next += 1
        ) {
            const top = elementsRef.current
                .get(next)
                ?.getBoundingClientRect().top;
            if (top === undefined || top > line) break;
            found = next;
        }
        return found;
    }, [elementsRef, layout, scrollerRef]);

    useEffect(() => {
        const box = scrollerRef.current;
        if (!box) return;
        let frame = 0;
        const update = (): void => {
            frame = 0;
            setIndex(find());
        };
        const look = (): void => {
            if (frame === 0) frame = requestAnimationFrame(update);
        };
        const sizes = new ResizeObserver(look);
        for (const element of [box, ...box.children]) sizes.observe(element);
        look();
        box.addEventListener('scroll', look, { passive: true });
        return () => {
            sizes.disconnect();
            box.removeEventListener('scroll', look);
            cancelAnimationFrame(frame);
        };
    }, [drawn, find, scrollerRef]);

    return { find, index };
}
