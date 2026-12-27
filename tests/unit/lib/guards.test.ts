import { describe, expect, it } from 'vitest';

import {
    isCount,
    isFlag,
    isNumber,
    isPosition,
    isText,
    listOf,
    oneOf,
    optional,
    orNull,
    recordOf,
    shape,
} from '~/lib/guards';

enum Bed {
    Herbs = 'herbs',
    Roses = 'roses',
}

interface Garden {
    readonly bed: Bed;
    readonly note?: string;
    readonly rows: readonly number[];
}

const isGarden = shape<Garden>({
    bed: oneOf(Bed),
    note: optional(isText),
    rows: listOf(isPosition),
});

describe('the guards of what a server sends', () => {
    it.each([
        ['a count', isCount, [0, 7], [-1, 1.5, NaN, '1', null]],
        ['a position', isPosition, [1], [0, -1, 1.5, '1']],
        ['a number', isNumber, [0, -1.5], [NaN, Infinity, '1']],
        ['a flag', isFlag, [true, false], [0, 'true', null]],
        ['a text', isText, ['', 'خاک'], [1, null, undefined]],
        ['one of a kind', oneOf(Bed), ['herbs'], ['Herbs', 'tulips', 0]],
        ['nothing or a text', orNull(isText), [null, ''], [undefined, 0]],
        ['a list', listOf(isText), [[], ['a']], [['a', 1], { 0: 'a' }, null]],
        [
            'a record',
            recordOf(isCount),
            [{}, { a: 1 }],
            [{ a: 'b' }, [1], null, 'a'],
        ],
    ] as const)('know %s', (_, isKnown, good, bad) => {
        expect(good.map((value) => isKnown(value))).toEqual(
            good.map(() => true),
        );
        expect(bad.map((value) => isKnown(value))).toEqual(
            bad.map(() => false),
        );
    });

    it('know a shape by each of its fields, whatever else it holds', () => {
        const garden = { bed: 'herbs', rows: [1, 2] };

        expect(isGarden(garden)).toBe(true);
        expect(isGarden({ ...garden, extra: 1, note: 'sunny' })).toBe(true);
        expect(isGarden({ ...garden, note: null })).toBe(false);
        expect(isGarden({ ...garden, rows: [0] })).toBe(false);
        expect(isGarden({ rows: [1] })).toBe(false);
        expect(isGarden([garden])).toBe(false);
        expect(isGarden(null)).toBe(false);
    });
});
