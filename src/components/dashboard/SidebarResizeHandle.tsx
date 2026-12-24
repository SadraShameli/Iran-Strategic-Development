'use client';

import type { KeyboardEvent, PointerEvent } from 'react';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import {
    clampSidebarWidth,
    DEFAULT_SIDEBAR_WIDTH,
    MAX_SIDEBAR_WIDTH,
    MIN_SIDEBAR_WIDTH,
    readSidebarWidth,
    sidebarWidthStyle,
    storeSidebarWidth,
} from '~/components/dashboard/sidebarWidth';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

const WRAPPER_SELECTOR = '[data-slot="sidebar-wrapper"]';
const KEY_STEP = 16;
const WIDTH_PROPERTY = '--sidebar-width';

const KEY_STEPS: Readonly<Record<TextDirection, ReadonlyMap<string, number>>> =
    {
        [TextDirection.LeftToRight]: new Map([
            ['ArrowLeft', -KEY_STEP],
            ['ArrowRight', KEY_STEP],
        ]),
        [TextDirection.RightToLeft]: new Map([
            ['ArrowLeft', KEY_STEP],
            ['ArrowRight', -KEY_STEP],
        ]),
    };

export function SidebarResizeHandle() {
    const t = useTranslations('dashboard.resize');
    const direction = useDirection();
    const handle = useRef<HTMLDivElement>(null);
    const dragging = useRef(false);
    const current = useRef(DEFAULT_SIDEBAR_WIDTH);
    const [width, setWidth] = useState(DEFAULT_SIDEBAR_WIDTH);

    const apply = (next: number): number => {
        const value = clampSidebarWidth(next);
        handle.current
            ?.closest<HTMLElement>(WRAPPER_SELECTOR)
            ?.style.setProperty(WIDTH_PROPERTY, sidebarWidthStyle(value));
        current.current = value;
        setWidth(value);
        return value;
    };

    useEffect(() => {
        const stored = readSidebarWidth();
        current.current = stored;
        setWidth(stored);
    }, []);

    const setResizing = (isResizing: boolean) => {
        const wrapper = handle.current?.closest<HTMLElement>(WRAPPER_SELECTOR);
        if (!wrapper) return;
        if (isResizing) wrapper.dataset.resizing = 'true';
        else delete wrapper.dataset.resizing;
    };

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragging.current = true;
        setResizing(true);
    };

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!dragging.current) return;
        const wrapper = handle.current?.closest<HTMLElement>(WRAPPER_SELECTOR);
        if (!wrapper) return;
        const { left, right } = wrapper.getBoundingClientRect();
        apply(
            direction === TextDirection.RightToLeft
                ? right - event.clientX
                : event.clientX - left,
        );
    };

    const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
        if (!dragging.current) return;
        dragging.current = false;
        event.currentTarget.releasePointerCapture(event.pointerId);
        setResizing(false);
        storeSidebarWidth(current.current);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const step = KEY_STEPS[direction].get(event.key);
        if (step === undefined) return;
        event.preventDefault();
        storeSidebarWidth(apply(current.current + step));
    };

    const onDoubleClick = () => {
        storeSidebarWidth(apply(DEFAULT_SIDEBAR_WIDTH));
    };

    return (
        <div
            aria-label={t('label')}
            aria-valuemax={MAX_SIDEBAR_WIDTH}
            aria-valuemin={MIN_SIDEBAR_WIDTH}
            aria-valuenow={width}
            className="absolute inset-y-0 inset-e-0 z-20 hidden w-1.5 cursor-col-resize touch-none transition-colors outline-none select-none group-data-[collapsible=icon]:hidden after:absolute after:inset-y-0 after:inset-e-0 after:w-px hover:bg-sidebar-border focus-visible:bg-sidebar-ring md:block"
            onDoubleClick={onDoubleClick}
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            ref={handle}
            role="slider"
            tabIndex={0}
            title={t('hint')}
        />
    );
}
