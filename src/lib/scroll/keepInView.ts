import { showInWideBox, wideBoxOf } from '~/lib/scroll/wideBox';

type Align = (target: Element) => void;

const STABLE_FRAMES = 3;
const MAX_FRAMES = 30;
export const SETTLED_PX = 1;
export const MOVES_BY_HAND = [
    'wheel',
    'touchmove',
    'pointerdown',
    'keydown',
] as const;

const READER_INTENT = ['wheel', 'touchstart', 'pointerdown'] as const;

export function keepInView(
    scroller: HTMLElement,
    target: Element,
    align: Align = toCentre,
    onSettled?: () => void,
): () => void {
    let frame = 0;
    let frames = 0;
    let stable = 0;
    let previous = NaN;
    const stop = (): void => {
        cancelAnimationFrame(frame);
        for (const type of READER_INTENT)
            scroller.removeEventListener(type, stop);
        globalThis.removeEventListener('keydown', stop);
    };
    const step = (): void => {
        const moved = target.getBoundingClientRect().top - previous;
        stable = Math.abs(moved) < SETTLED_PX ? stable + 1 : 0;
        align(target);
        previous = target.getBoundingClientRect().top;
        frames += 1;
        if (stable >= STABLE_FRAMES || frames >= MAX_FRAMES) {
            stop();
            onSettled?.();
            return;
        }
        frame = requestAnimationFrame(step);
    };
    for (const type of READER_INTENT) {
        scroller.addEventListener(type, stop, { passive: true });
    }
    globalThis.addEventListener('keydown', stop);
    step();
    return stop;
}

export function onceMoved(
    scroller: HTMLElement,
    target: Element,
    onMoved: () => void,
): () => void {
    const offset = (): number =>
        target.getBoundingClientRect().top - visibleTop(scroller);
    const settled = offset();
    const stop = (): void => {
        scroller.removeEventListener('scroll', onScroll);
    };
    const onScroll = (): void => {
        if (Math.abs(offset() - settled) <= SETTLED_PX) return;
        stop();
        onMoved();
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return stop;
}

export function toCentre(target: Element): void {
    target.scrollIntoView({ block: 'center' });
    wideBoxOf(target)?.scrollIntoView({ block: 'center', inline: 'nearest' });
}

export function toEnd(scroller: HTMLElement): Align {
    return () => {
        scroller.scrollTop = scroller.scrollHeight;
    };
}

export function toOffset(scroller: HTMLElement, offset: number): Align {
    return (target) => {
        showInWideBox(target);
        const top = target.getBoundingClientRect().top - visibleTop(scroller);
        scroller.scrollTop += top - offset;
    };
}

export function visibleTop(scroller: HTMLElement): number {
    return scroller === scroller.ownerDocument.scrollingElement
        ? 0
        : scroller.getBoundingClientRect().top;
}
