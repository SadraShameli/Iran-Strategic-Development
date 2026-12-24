const STABLE_FRAMES = 3;
const MAX_FRAMES = 30;
const SETTLED_PX = 1;
const READER_INTENT = ['wheel', 'touchstart', 'pointerdown'] as const;

export function keepInView(scroller: HTMLElement, target: Element): () => void {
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
        target.scrollIntoView({ block: 'center' });
        const top = target.getBoundingClientRect().top;
        stable = Math.abs(top - previous) < SETTLED_PX ? stable + 1 : 0;
        previous = top;
        frames += 1;
        if (stable >= STABLE_FRAMES || frames >= MAX_FRAMES) {
            stop();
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
