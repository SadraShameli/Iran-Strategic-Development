import { vi } from 'vitest';

export function hideTools(...hidden: readonly string[]): void {
    const shown = [new DOMRect(0, 0, 28, 28)];
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
        function (this: HTMLElement) {
            const isHidden = hidden.includes(this.dataset.tool ?? '');
            const rects = isHidden ? [] : shown;
            return Object.assign(rects.slice(), {
                item: (index: number) => rects[index] ?? null,
            });
        },
    );
}
