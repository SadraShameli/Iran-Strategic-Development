const WIDE_BOX = '[data-wide]';

export function isOutOfWideBox(element: Element): boolean {
    const box = wideBoxOf(element);
    if (box === null) return false;
    const { bottom, top } = element.getBoundingClientRect();
    const around = box.getBoundingClientRect();
    return bottom <= around.top || top >= around.bottom;
}

export function showInWideBox(element: Element): void {
    const box = wideBoxOf(element);
    if (box === null || !isOutOfWideBox(element)) return;
    const head = box.querySelector('thead')?.getBoundingClientRect().height;
    box.scrollTop +=
        element.getBoundingClientRect().top -
        box.getBoundingClientRect().top -
        (head ?? 0);
}

export function wideBoxOf(element: Element): Element | null {
    return element.closest(WIDE_BOX);
}
