import { describe, expect, it } from 'vitest';

import { clampRow, nextRowIndex } from '~/lib/book/research/researchRows';

describe('nextRowIndex', () => {
    it.each([
        ['ArrowDown', 3, 4],
        ['ArrowDown', 9, 9],
        ['ArrowUp', 3, 2],
        ['ArrowUp', 0, 0],
        ['Home', 7, 0],
        ['End', 2, 9],
        ['PageDown', 2, 6],
        ['PageDown', 8, 9],
        ['PageUp', 7, 3],
        ['PageUp', 1, 0],
    ])('moves %s from row %i to row %i in ten rows', (key, current, next) => {
        expect(nextRowIndex(key, current, 10, 4)).toBe(next);
    });

    it('ignores other keys and empty lists', () => {
        expect(nextRowIndex('Enter', 3, 10, 4)).toBeNull();
        expect(nextRowIndex('a', 3, 10, 4)).toBeNull();
        expect(nextRowIndex('ArrowDown', 0, 0, 4)).toBeNull();
    });
});

describe('clampRow', () => {
    it('keeps a row inside the list', () => {
        expect(clampRow(-4, 10)).toBe(0);
        expect(clampRow(15, 10)).toBe(9);
        expect(clampRow(4, 10)).toBe(4);
        expect(clampRow(4, 0)).toBe(0);
    });
});
