export enum TableLayout {
    Compact,
    Medium,
    Wide,
    Full,
}

const MEDIUM_WIDTH = 672;
const WIDE_WIDTH = 1024;
const FULL_WIDTH = 1280;

export function layoutAt(width: number): TableLayout {
    if (width < MEDIUM_WIDTH) return TableLayout.Compact;
    if (width < WIDE_WIDTH) return TableLayout.Medium;
    return width < FULL_WIDTH ? TableLayout.Wide : TableLayout.Full;
}
