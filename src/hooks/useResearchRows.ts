'use client';

import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import {
    type KeyboardEvent,
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { clampRow, nextRowIndex } from '~/lib/book/research/researchRows';
import { MOVES_BY_HAND } from '~/lib/scroll/keepInView';

const OVERSCAN = 8;
const ROWS_IN_SIGHT = 3;
const REST_MS = 150;
const TAKES_OVER = [...MOVES_BY_HAND, 'pointermove'] as const;

export function useResearchRows(
    count: number,
    rowHeight: number,
    activeIndex: number,
) {
    const scroller = useRef<HTMLDivElement>(null);
    const pendingFocus = useRef<null | number>(null);
    const movedByReader = useRef(false);
    const [focused, setFocused] = useState<null | number>(null);
    const tabStop = clampRow(focused ?? activeIndex, count);
    const rows = useVirtualizer({
        count,
        estimateSize: () => rowHeight,
        getScrollElement: () => scroller.current,
        overscan: OVERSCAN,
        rangeExtractor: (range) => {
            const near = defaultRangeExtractor(range);
            if (count === 0) return near;
            const active = clampRow(activeIndex, count);
            return [...new Set([...near, active, tabStop])].toSorted(
                (a, b) => a - b,
            );
        },
        useFlushSync: false,
    });

    const showActive = useEffectEvent((margin: number) => {
        if (activeIndex >= count) return;
        const box = scroller.current;
        const row = rows
            .getVirtualItems()
            .find(({ index }) => index === activeIndex);
        const isInSight =
            box !== null &&
            row !== undefined &&
            row.start >= box.scrollTop + margin &&
            row.end <= box.scrollTop + box.clientHeight - margin;
        if (!isInSight) rows.scrollToIndex(activeIndex, { align: 'center' });
    });

    useEffect(() => {
        movedByReader.current = false;
        showActive(ROWS_IN_SIGHT * rowHeight);
    }, [activeIndex, count, rowHeight]);

    useEffect(() => {
        const box = scroller.current;
        if (!box) return;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const onReader = (): void => {
            movedByReader.current = true;
        };
        const look = (): void => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                if (!movedByReader.current) showActive(0);
            }, REST_MS);
        };
        const sizes = new ResizeObserver(look);
        sizes.observe(box);
        box.addEventListener('scroll', look, { passive: true });
        for (const type of TAKES_OVER) {
            box.addEventListener(type, onReader, { passive: true });
        }
        return () => {
            clearTimeout(timer);
            sizes.disconnect();
            box.removeEventListener('scroll', look);
            for (const type of TAKES_OVER) {
                box.removeEventListener(type, onReader);
            }
        };
    }, []);

    useEffect(() => {
        if (pendingFocus.current !== tabStop) return;
        const row = scroller.current?.querySelector<HTMLElement>(
            `[data-row="${CSS.escape(String(tabStop))}"]`,
        );
        if (!row) return;
        pendingFocus.current = null;
        row.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
        const { endIndex, startIndex } = rows.range ?? {
            endIndex: 0,
            startIndex: 0,
        };
        const page = Math.max(1, endIndex - startIndex);
        const next = nextRowIndex(event.key, tabStop, count, page);
        if (next === null) return;
        event.preventDefault();
        pendingFocus.current = next;
        setFocused(next);
        rows.scrollToIndex(next, { align: 'auto' });
    };

    const onRowFocus = useCallback((index: number) => {
        setFocused(index);
    }, []);

    return { onKeyDown, onRowFocus, rows, scroller, tabStop };
}
