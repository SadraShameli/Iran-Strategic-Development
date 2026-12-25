import { SETTLED_PX, toOffset, visibleTop } from '~/lib/scroll/keepInView';
import { scrollSource } from '~/lib/scroll/keptPlace';
import { isOutOfWideBox } from '~/lib/scroll/wideBox';

export interface PlaceHold {
    readonly keep: () => void;
    readonly refresh: () => void;
    readonly remember: () => void;
    readonly stop: () => void;
}

interface Held {
    readonly element: Element;
    readonly height: number;
    readonly offset: number;
    readonly width: number;
}

export function holdPlace(
    scroller: HTMLElement,
    parts: Iterable<Element>,
    find: () => Element | null,
): PlaceHold {
    let held: Held | null = null;
    const remember = (): void => {
        const element = scroller.scrollTop > 0 ? find() : null;
        held = element && heldIn(scroller, element);
    };
    const refresh = (): void => {
        if (held === null || isLeft(scroller, held)) remember();
    };
    const keep = (): void => {
        if (held === null) return;
        if (!held.element.isConnected) {
            remember();
            return;
        }
        if (isMoved(scroller, held)) {
            toOffset(scroller, wantedOffset(held))(held.element);
        }
        held = { ...held, width: scroller.clientWidth };
    };
    const source = scrollSource(scroller);
    const sizes = new ResizeObserver(keep);
    for (const part of parts) sizes.observe(part);
    source.addEventListener('scroll', refresh, {
        capture: true,
        passive: true,
    });
    return {
        keep,
        refresh,
        remember,
        stop: () => {
            sizes.disconnect();
            source.removeEventListener('scroll', refresh, { capture: true });
        },
    };
}

function heldIn(scroller: HTMLElement, element: Element): Held {
    const { height, top } = element.getBoundingClientRect();
    return {
        element,
        height,
        offset: top - visibleTop(scroller),
        width: scroller.clientWidth,
    };
}

function isLeft(scroller: HTMLElement, held: Held): boolean {
    const isSameWidth = held.width === scroller.clientWidth;
    return (
        !held.element.isConnected || (isSameWidth && isMoved(scroller, held))
    );
}

function isMoved(scroller: HTMLElement, held: Held): boolean {
    const { offset } = heldIn(scroller, held.element);
    return (
        Math.abs(offset - wantedOffset(held)) > SETTLED_PX ||
        isOutOfWideBox(held.element)
    );
}

function wantedOffset({ element, height, offset }: Held): number {
    return offset < 0 && height > 0
        ? (offset * element.getBoundingClientRect().height) / height
        : offset;
}
