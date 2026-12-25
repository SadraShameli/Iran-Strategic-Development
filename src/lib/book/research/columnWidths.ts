import { inlineText } from '~/lib/book/research/researchInline';

interface Cells {
    readonly header: readonly string[];
    readonly rows: readonly { readonly cells: readonly string[] }[];
}

const REM_PER_CHARACTER = 0.55;
const CELL_PADDING = 1.6;
const WIDEST_FOR_TEXT = 10;
const WIDEST_FOR_WORD = 20;
const WORD_GAP = /\s+/u;

export function columnWidths({ header, rows }: Cells): number[] {
    return header.map((title, index) => {
        const texts = [title, ...rows.map((row) => row.cells[index] ?? '')].map(
            (cell) => inlineText(cell),
        );
        const words = texts.flatMap((text) => text.split(WORD_GAP));
        return Math.max(
            Math.min(WIDEST_FOR_TEXT, widthOf(texts)),
            Math.min(WIDEST_FOR_WORD, widthOf(words)),
        );
    });
}

function widthOf(texts: readonly string[]): number {
    const longest = Math.max(0, ...texts.map((text) => text.length));
    return CELL_PADDING + longest * REM_PER_CHARACTER;
}
