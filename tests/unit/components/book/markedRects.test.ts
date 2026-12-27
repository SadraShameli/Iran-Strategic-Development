import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import {
    markedRect,
    type MarkRect,
    markRects,
} from '~/components/book/viewer/markedRects';

const CODES = {
    constructPath: 1,
    restore: 2,
    save: 3,
    setFillRGBColor: 4,
    transform: 5,
};
const PAGE_HEIGHT = 680;
const HIT_FILL = /#let hit-fill = rgb\("(#[\da-f]{6})"\)/u;

async function colorOfMatches(): Promise<string> {
    const template = await readFile('typst/highlight.typ', 'utf8');
    const color = HIT_FILL.exec(template)?.[1];
    if (!color) throw new Error('typst/highlight.typ names no hit-fill');
    return color;
}

function word(left: number, baseline: number): MarkRect {
    return { height: 16.4, left, top: baseline - 10.8, width: 30 };
}

describe('markRects', () => {
    it('finds the boxes in the colour that Typst gives a match and nothing else', async () => {
        const color = await colorOfMatches();
        const box = new Float32Array([0, -5, 28, 11]);
        const line = new Float32Array([0, 0, 368, 24]);
        expect(
            markRects(
                {
                    argsArray: [
                        null,
                        [1, 0, 0, -1, 100, 600],
                        [color],
                        [22, [], box],
                        null,
                        null,
                        [1, 0, 0, -1, 56, 500],
                        ['#f5f5f5'],
                        [22, [], line],
                        null,
                        [22, [], line],
                    ],
                    fnArray: [3, 5, 4, 1, 2, 3, 5, 4, 1, 2, 1],
                },
                CODES,
                PAGE_HEIGHT,
            ),
        ).toEqual([{ height: 16, left: 100, top: 75, width: 28 }]);
    });
});

describe('markedRect', () => {
    it('counts from the top and, on one line, from the right', () => {
        const rects = [word(50, 200), word(300, 100), word(200, 200)];

        expect(markedRect(rects, [100, 200, 200], 0)).toEqual(word(300, 100));
        expect(markedRect(rects, [100, 200, 200], 1)).toEqual(word(200, 200));
        expect(markedRect(rects, [100, 200, 200], 2)).toEqual(word(50, 200));
    });

    it('follows a word that moved to the start of the next line', () => {
        const rects = [word(390, 118), word(200, 118)];

        expect(markedRect(rects, [100, 118], 0)).toEqual(word(390, 118));
        expect(markedRect(rects, [100, 118], 1)).toEqual(word(200, 118));
    });

    it('does not count the second half of a broken match', () => {
        const rects = [word(60, 100), word(390, 118), word(200, 118)];

        expect(markedRect(rects, [100, 118], 0)).toEqual(word(60, 100));
        expect(markedRect(rects, [100, 118], 1)).toEqual(word(200, 118));
    });

    it('finds nothing on a page without boxes', () => {
        expect(markedRect([], [100], 0)).toBeNull();
    });
});
