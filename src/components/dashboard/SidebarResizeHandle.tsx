'use client';

import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

import { GripVerticalIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, useSyncExternalStore } from 'react';

import {
    clampSidebarWidth,
    DEFAULT_SIDEBAR_WIDTH,
    MAX_SIDEBAR_WIDTH,
    MIN_SIDEBAR_WIDTH,
    readSidebarWidth,
    sidebarWidthStyle,
    storeSidebarWidth,
} from '~/components/dashboard/sidebarWidth';
import { IconTooltip } from '~/components/ui/tooltip';
import { subscribeNever } from '~/hooks/subscribeNever';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

const WRAPPER_SELECTOR = '[data-slot="sidebar-wrapper"]';
const KEY_STEP = 16;
const TOOLTIP_DELAY_MS = 500;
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
    const stored = useSyncExternalStore(
        subscribeNever,
        readSidebarWidth,
        usualWidth,
    );
    const chosen = useRef<null | number>(null);
    const [shown, setShown] = useState<null | number>(null);
    const [isDragging, setIsDragging] = useState(false);

    const apply = (next: number): number => {
        const value = clampSidebarWidth(next);
        handle.current
            ?.closest<HTMLElement>(WRAPPER_SELECTOR)
            ?.style.setProperty(WIDTH_PROPERTY, sidebarWidthStyle(value));
        chosen.current = value;
        setShown(value);
        return value;
    };

    const setResizing = (isResizing: boolean) => {
        setIsDragging(isResizing);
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

    const onLostPointerCapture = () => {
        if (!dragging.current) return;
        dragging.current = false;
        setResizing(false);
        storeSidebarWidth(chosen.current ?? stored);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const step = KEY_STEPS[direction].get(event.key);
        if (step === undefined) return;
        event.preventDefault();
        storeSidebarWidth(apply((chosen.current ?? stored) + step));
    };

    const onDoubleClick = () => {
        storeSidebarWidth(apply(DEFAULT_SIDEBAR_WIDTH));
    };

    return (
        <IconTooltip
            delayDuration={TOOLTIP_DELAY_MS}
            hidden={isDragging}
            label={t('hint')}
            side={direction === TextDirection.RightToLeft ? 'left' : 'right'}
        >
            <div
                aria-label={t('label')}
                aria-valuemax={MAX_SIDEBAR_WIDTH}
                aria-valuemin={MIN_SIDEBAR_WIDTH}
                aria-valuenow={shown ?? stored}
                className="group/handle absolute inset-y-0 inset-e-0 z-20 hidden w-1.5 cursor-col-resize touch-none items-center justify-center outline-none select-none group-data-[collapsible=icon]:hidden md:flex pointer-coarse:-inset-e-3 pointer-coarse:w-7"
                onDoubleClick={onDoubleClick}
                onKeyDown={onKeyDown}
                onLostPointerCapture={onLostPointerCapture}
                onMouseDown={keepBrowserFromDragging}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                ref={handle}
                role="slider"
                tabIndex={0}
            >
                <span
                    aria-hidden
                    className="absolute inset-y-0 w-px transition-colors group-hover/handle:bg-input group-focus-visible/handle:bg-ring group-data-[resizing=true]/sidebar-wrapper:bg-ring after:absolute after:inset-x-[-1.5px] after:inset-y-0 after:transition-colors group-focus-visible/handle:after:bg-focus group-data-[resizing=true]/sidebar-wrapper:after:bg-focus"
                />
                <span
                    aria-hidden
                    className="relative z-10 flex h-8 w-4 shrink-0 items-center justify-center rounded-sm border border-input bg-card text-muted-foreground opacity-0 transition-[opacity,color,border-color] group-hover/handle:text-foreground group-hover/handle:opacity-100 group-focus-visible/handle:border-ring group-focus-visible/handle:opacity-100 group-data-[resizing=true]/sidebar-wrapper:border-ring group-data-[resizing=true]/sidebar-wrapper:opacity-100 before:absolute before:size-11 pointer-coarse:h-11 pointer-coarse:w-5 pointer-coarse:opacity-100 pointer-fine:before:hidden"
                >
                    <GripVerticalIcon className="size-3" />
                </span>
            </div>
        </IconTooltip>
    );
}

function keepBrowserFromDragging(event: MouseEvent): void {
    event.preventDefault();
}

function usualWidth(): number {
    return DEFAULT_SIDEBAR_WIDTH;
}
