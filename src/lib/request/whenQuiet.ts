const LONGEST_WAIT_MS = 2000;
const WITHOUT_IDLE_MS = 200;

export function whenQuiet(begin: () => void): () => void {
    let hasLeft = false;
    const start = (): void => {
        if (!hasLeft) begin();
    };
    const wait = (): void => {
        if (typeof requestIdleCallback === 'undefined') {
            setTimeout(start, WITHOUT_IDLE_MS);
        } else {
            requestIdleCallback(start, { timeout: LONGEST_WAIT_MS });
        }
    };
    if (document.readyState === 'complete') wait();
    else globalThis.addEventListener('load', wait, { once: true });
    return () => {
        hasLeft = true;
        globalThis.removeEventListener('load', wait);
    };
}
