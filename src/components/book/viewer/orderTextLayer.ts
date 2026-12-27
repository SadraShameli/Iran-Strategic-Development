const WORD_SELECTOR = 'span:not(.markedContent)';

export function orderTextLayer(layer: HTMLElement): void {
    for (const run of layer.children) {
        const words = [...run.querySelectorAll<HTMLElement>(WORD_SELECTOR)];
        if (!words.some(({ dir }) => dir === 'rtl')) continue;
        run.replaceChildren(
            ...run.querySelectorAll('br'),
            ...words.toSorted((a, b) => leftOf(b) - leftOf(a)),
        );
    }
}

function leftOf({ style }: HTMLElement): number {
    return Number(style.left.replace('%', ''));
}
