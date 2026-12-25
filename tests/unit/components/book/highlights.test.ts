import { describe, expect, it } from 'vitest';

import {
    firstHitIndex,
    hitMark,
    hitTarget,
    parseHighlightResponse,
    planHitJump,
    steppedHitIndex,
} from '~/components/book/highlights';

const HITS = [
    { page: 3, y: 400 },
    { page: 12, y: 90 },
    { page: 12, y: 300 },
    { page: 40, y: 50 },
];

describe('parseHighlightResponse', () => {
    it('accepts the highlight contract and orders hits through the book', () => {
        expect(
            parseHighlightResponse({
                hits: [
                    { page: 12, y: 300 },
                    { page: 3, y: 400 },
                    { page: 12, y: 90 },
                ],
                pdf: 'c'.repeat(64),
            }),
        ).toEqual({
            hits: [
                { page: 3, y: 400 },
                { page: 12, y: 90 },
                { page: 12, y: 300 },
            ],
            pdf: 'c'.repeat(64),
        });
    });

    it.each([
        ['a missing pdf', { hits: [] }],
        ['a pdf id that could escape the route', { hits: [], pdf: '../book' }],
        ['a pdf id of the wrong length', { hits: [], pdf: 'c'.repeat(16) }],
        ['a hit without a page', { hits: [{ y: 1 }], pdf: 'c'.repeat(64) }],
        ['not an object', 'nope'],
    ])('rejects %s', (_, body) => {
        expect(parseHighlightResponse(body)).toBeNull();
    });
});

it('accepts a 40-character highlight id as well as a 64-character version', () => {
    expect(parseHighlightResponse({ hits: [], pdf: 'c'.repeat(40) })?.pdf).toBe(
        'c'.repeat(40),
    );
});

describe('firstHitIndex', () => {
    it('picks the first hit on or after the requested page', () => {
        expect(firstHitIndex(HITS, 12)).toBe(1);
        expect(firstHitIndex(HITS, 13)).toBe(3);
        expect(firstHitIndex(HITS, 1)).toBe(0);
    });

    it('falls back to the last hit before the page, or none', () => {
        expect(firstHitIndex(HITS, 41)).toBe(3);
        expect(firstHitIndex([], 5)).toBeNull();
    });
});

describe('hitMark', () => {
    it('counts the match among the matches of its page', () => {
        expect(hitMark(HITS, 2)).toEqual({
            lines: [90, 300],
            order: 1,
            page: 12,
        });
        expect(hitMark(HITS, 9)).toBeNull();
        expect(hitMark(HITS, null)).toBeNull();
    });
});

describe('hitTarget', () => {
    it('leaves some context above the hit without going past the page top', () => {
        expect(hitTarget({ page: 12, y: 300 })).toEqual({ page: 12, top: 228 });
        expect(hitTarget({ page: 12, y: 30 })).toEqual({ page: 12, top: 0 });
    });
});

describe('planHitJump', () => {
    it('goes to the first hit of the book when no page was asked for', () => {
        expect(planHitJump(HITS, null)).toEqual({
            index: 0,
            target: { page: 3, top: 328 },
        });
    });

    it('goes to the first hit on or just after the requested page', () => {
        expect(planHitJump(HITS, 12)).toEqual({
            index: 1,
            target: { page: 12, top: 18 },
        });
        expect(planHitJump(HITS, 38)).toEqual({
            index: 3,
            target: { page: 40, top: 0 },
        });
    });

    it('stays on the requested page when the next hit is far away', () => {
        expect(planHitJump(HITS, 20)).toEqual({ index: 3, target: null });
    });

    it('does nothing without hits', () => {
        expect(planHitJump([], 5)).toEqual({ index: null, target: null });
    });
});

describe('steppedHitIndex', () => {
    it.each([
        ['the next match', 1, 12, 1, 2],
        ['the first after the last', 3, 40, 1, 0],
        ['the last before the first', 0, 3, -1, 3],
        ['the match after the page, without a current one', null, 20, 1, 3],
        ['the match before the page, without a current one', null, 20, -1, 2],
        ['the first match, past the last one', null, 41, 1, 0],
        ['the last match, past the last one', null, 41, -1, 3],
    ] as const)('goes to %s', (_, current, page, direction, index) => {
        expect(steppedHitIndex(HITS, current, page, direction)).toBe(index);
    });
});
