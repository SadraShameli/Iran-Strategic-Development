'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import {
    type KeyboardEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';

import { clampRow, nextRowIndex } from '~/lib/book/research/researchRows';

const OVERSCAN = 8;

export function useResearchRows(
    count: number,
    rowHeight: number,
    activeIndex: null | number,
) {
    const scroller = useRef<HTMLDivElement>(null);
    const pendingFocus = useRef(false);
    const [focused, setFocused] = useState<null | number>(null);
    const rows = useVirtualizer({
        count,
        estimateSize: () => rowHeight,
        getScrollElement: () => scroller.current,
        overscan: OVERSCAN,
        useFlushSync: false,
    });
    const tabStop = clampRow(
        focused ?? (activeIndex !== null && activeIndex >= 0 ? activeIndex : 0),
        count,
    );

    useEffect(() => {
        if (activeIndex === null || activeIndex < 0 || activeIndex >= count) {
            return;
        }
        rows.scrollToIndex(activeIndex, { align: 'auto' });
    }, [activeIndex, count, rows]);

    useEffect(() => {
        if (!pendingFocus.current) return;
        const row = scroller.current?.querySelector<HTMLElement>(
            `[data-row="${CSS.escape(String(tabStop))}"]`,
        );
        if (!row) return;
        pendingFocus.current = false;
        row.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
        const next = nextRowIndex(event.key, tabStop, count);
        if (next === null) return;
        event.preventDefault();
        pendingFocus.current = true;
        setFocused(next);
        rows.scrollToIndex(next, { align: 'auto' });
    };

    const onRowFocus = useCallback((index: number) => {
        setFocused(index);
    }, []);

    return { onKeyDown, onRowFocus, rows, scroller, tabStop };
}
