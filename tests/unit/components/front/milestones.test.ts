import { describe, expect, it } from 'vitest';

import { trailPosition } from '~/components/front/milestones';

const MILESTONES = [
    { at: 0.4, read: 0.2 },
    { at: 0.6, read: 0.8 },
];

describe('trailPosition', () => {
    it('reaches a milestone exactly when its section is reached', () => {
        expect(trailPosition(0.2, MILESTONES)).toBeCloseTo(0.4);
        expect(trailPosition(0.8, MILESTONES)).toBeCloseTo(0.6);
    });

    it('moves evenly between two milestones and from edge to edge', () => {
        expect(trailPosition(0, MILESTONES)).toBe(0);
        expect(trailPosition(0.1, MILESTONES)).toBeCloseTo(0.2);
        expect(trailPosition(0.5, MILESTONES)).toBeCloseTo(0.5);
        expect(trailPosition(0.9, MILESTONES)).toBeCloseTo(0.8);
        expect(trailPosition(1, MILESTONES)).toBe(1);
    });

    it('follows the reading alone where the header shows no sections', () => {
        expect(trailPosition(0.37, [])).toBeCloseTo(0.37);
    });
});
