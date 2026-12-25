export function clampRow(index: number, count: number): number {
    return Math.min(Math.max(index, 0), Math.max(count - 1, 0));
}

export function nextRowIndex(
    key: string,
    current: number,
    count: number,
    page: number,
): null | number {
    if (count === 0) return null;
    switch (key) {
        case 'ArrowDown': {
            return clampRow(current + 1, count);
        }
        case 'ArrowUp': {
            return clampRow(current - 1, count);
        }
        case 'End': {
            return count - 1;
        }
        case 'Home': {
            return 0;
        }
        case 'PageDown': {
            return clampRow(current + page, count);
        }
        case 'PageUp': {
            return clampRow(current - page, count);
        }
        default: {
            return null;
        }
    }
}
