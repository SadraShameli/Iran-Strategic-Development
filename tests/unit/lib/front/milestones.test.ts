import { describe, expect, it } from 'vitest';

import { trailPosition } from '~/components/front/milestones';

const MILESTONES = [
    { at: 0.2, read: 0.5 },
    { at: 0.8, read: 0.75 },
];

describe('trailPosition', () => {
    it('follows the reading itself without milestones', () => {
        expect([0, 0.3, 1].map((read) => trailPosition(read, []))).toEqual([
            0, 0.3, 1,
        ]);
    });

    it('is at each milestone when the reader is', () => {
        expect(trailPosition(0.5, MILESTONES)).toBeCloseTo(0.2);
        expect(trailPosition(0.75, MILESTONES)).toBeCloseTo(0.8);
    });

    it('moves evenly between two milestones', () => {
        expect(trailPosition(0.25, MILESTONES)).toBeCloseTo(0.1);
        expect(trailPosition(0.625, MILESTONES)).toBeCloseTo(0.5);
        expect(trailPosition(0.875, MILESTONES)).toBeCloseTo(0.9);
    });

    it('stays on the trail before the start and after the end', () => {
        expect(
            [-0.5, 1, 1.5].map((read) => trailPosition(read, MILESTONES)),
        ).toEqual([0, 1, 1]);
    });

    it('never divides by zero when two milestones share a place', () => {
        const shared = [
            { at: 0.3, read: 0.5 },
            { at: 0.6, read: 0.5 },
        ];

        expect(trailPosition(0.5, shared)).toBeCloseTo(0.6);
        expect(trailPosition(0.25, shared)).toBeCloseTo(0.15);
    });
});
