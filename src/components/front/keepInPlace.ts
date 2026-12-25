const FOLLOW_MS = 400;
const SMALLEST_STEP = 0.5;
const READER_MOVES = ['wheel', 'touchstart', 'keydown'] as const;

export function keepInPlace(element: HTMLElement): void {
    const { top } = element.getBoundingClientRect();
    const end = performance.now() + FOLLOW_MS;
    const following = new AbortController();
    const { signal } = following;
    for (const move of READER_MOVES) {
        addEventListener(
            move,
            () => {
                following.abort();
            },
            { passive: true, signal },
        );
    }
    const follow = (now: number) => {
        if (signal.aborted) return;
        const moved = element.getBoundingClientRect().top - top;
        if (Math.abs(moved) >= SMALLEST_STEP) {
            scrollBy({ behavior: 'instant', top: moved });
        }
        if (now < end) requestAnimationFrame(follow);
        else following.abort();
    };
    requestAnimationFrame(follow);
}
