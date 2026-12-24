import { describe, expect, it } from 'vitest';

import {
    isRtlText,
    readingLines,
    type TextBox,
} from '~/components/book/viewer/readingOrder';

function box(left: number, top: number, isRtl = true): TextBox {
    return { height: 10, isRtl, left, right: left + 20, top };
}

describe('readingLines', () => {
    it('reads a right-to-left line from its right edge, line after line', () => {
        const boxes = [
            box(0, 0),
            box(40, 0),
            box(20, 0),
            box(30, 20),
            box(0, 20),
        ];

        expect(readingLines(boxes)).toEqual([
            [1, 2, 0],
            [3, 4],
        ]);
    });

    it('keeps a bullet at the right edge first on its line', () => {
        const boxes = [box(0, 0), box(100, 1), box(40, 0)];

        expect(readingLines(boxes)).toEqual([[1, 2, 0]]);
    });

    it('reads a left-to-right line from its left edge', () => {
        const boxes = [box(40, 0, false), box(0, 0, false)];

        expect(readingLines(boxes)).toEqual([[1, 0]]);
    });
});

describe('isRtlText', () => {
    it('detects Persian letters but not digits or Latin', () => {
        expect(isRtlText('شهر')).toBe(true);
        expect(isRtlText('Iran 1450')).toBe(false);
    });
});
