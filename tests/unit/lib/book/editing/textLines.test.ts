import { describe, expect, it } from 'vitest';

import { lineEnd, lineStart, marksLength } from '~/lib/book/editing/textLines';

describe('the lines of a text', () => {
    it('start and end at the breaks around a position', () => {
        const text = '\nباغ\nخاک';

        expect([0, 1, 3, 4, 5, 8].map((at) => lineStart(text, at))).toEqual([
            0, 1, 1, 1, 5, 5,
        ]);
        expect([0, 1, 4, 5, 8].map((at) => lineEnd(text, at))).toEqual([
            0, 4, 4, 8, 8,
        ]);
        expect(lineStart(text, -1)).toBe(0);
    });

    it.each([
        ['باغ', 0],
        ['## باغ', 3],
        ['12. باغ', 4],
        ['  - باغ', 4],
        ['> - باغ', 4],
        ['۱. باغ', 0],
        ['12 باغ', 0],
        ['**باغ**', 0],
    ])('say where the words of %j begin', (line, length) => {
        expect(marksLength(line)).toBe(length);
    });
});
