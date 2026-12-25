import { describe, expect, it } from 'vitest';

import { type Milestone, trailPosition } from '~/components/front/milestones';

const MILESTONES = [
    { at: 0.37, read: 0.03 },
    { at: 0.43, read: 0.16 },
    { at: 0.5, read: 0.37 },
    { at: 0.57, read: 0.7 },
    { at: 0.63, read: 0.77 },
];
const STEPS = Array.from({ length: 2001 }, (_, step) => step / 2000);

function positions(milestones: readonly Milestone[]): number[] {
    return STEPS.map((read) => trailPosition(read, milestones));
}

function speedsAround(read: number): number[] {
    return [-0.0005, 0.0005].map(
        (step) =>
            (trailPosition(read + step, MILESTONES) -
                trailPosition(read, MILESTONES)) /
            step,
    );
}

describe('trailPosition', () => {
    it('is at each milestone when the reader is', () => {
        for (const { at, read } of MILESTONES) {
            expect(trailPosition(read, MILESTONES)).toBeCloseTo(at);
        }
    });

    it('goes from edge to edge and never back', () => {
        const places = positions(MILESTONES);

        expect(places[0]).toBe(0);
        expect(places.at(-1)).toBe(1);
        expect(places).toEqual(places.toSorted((a, b) => a - b));
    });

    it('slows down before a milestone instead of braking on it', () => {
        for (const { read } of MILESTONES) {
            const [before = 0, after = 0] = speedsAround(read);
            expect(Math.abs(before - after)).toBeLessThan(0.5);
        }
    });

    it('follows the reading alone where the header shows no sections', () => {
        expect(trailPosition(0.37, [])).toBeCloseTo(0.37);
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
        expect(positions(shared).every(Number.isFinite)).toBe(true);
    });
});
