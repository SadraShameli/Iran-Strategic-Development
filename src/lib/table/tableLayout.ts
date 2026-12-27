export enum TableLayout {
    Compact,
    Medium,
    Wide,
    Full,
}

const MEDIUM_REM = 42;
const WIDE_REM = 64;
const FULL_REM = 80;

export function layoutAt(rem: number): TableLayout {
    if (rem < MEDIUM_REM) return TableLayout.Compact;
    if (rem < WIDE_REM) return TableLayout.Medium;
    return rem < FULL_REM ? TableLayout.Wide : TableLayout.Full;
}
