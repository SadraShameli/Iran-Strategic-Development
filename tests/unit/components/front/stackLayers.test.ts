import { describe, expect, it } from 'vitest';

import { createShapes, Shape } from '~/components/front/scene/shapes';
import {
    Scene,
    sceneSpans,
    type StoryLayout,
} from '~/components/front/scene/timeline';

const FULL_STACK = 7;
const FULL_SIDE = 42;
const LAYOUT: StoryLayout = {
    claim: { height: 2700, top: 1000 },
    closing: { height: 1000, top: 22_700 },
    cycle: { height: 1000, top: 3700 },
    horizons: { height: 5200, top: 17_400 },
    lands: { height: 7600, top: 9200 },
    plan: null,
    school: { height: 4200, top: 4700 },
    viewport: 1000,
};

function stackOf(layers: number) {
    const values = createShapes(layers)[Shape.Stack];
    const lit = new Map<number, number>();
    for (let index = 0; index < values.length; index += 4) {
        const height = values[index + 1] ?? 0;
        if ((values[index + 3] ?? 0) > 0) {
            lit.set(height, (lit.get(height) ?? 0) + 1);
        }
    }
    const heights = lit.keys().toArray();
    return {
        counts: new Set(lit.values()),
        height: Math.max(...heights) - Math.min(...heights),
        layers: lit.size,
    };
}

describe('the stack of the plan', () => {
    it('keeps its look with seven parts', () => {
        const { counts, height, layers } = stackOf(FULL_STACK);

        expect(layers).toBe(FULL_STACK);
        expect([...counts]).toEqual([FULL_SIDE ** 2]);
        expect(height).toBeCloseTo(6 * 0.42);
    });

    it.each([1, 3, 8, 12])(
        'has a whole layer for each of %i parts',
        (parts) => {
            const { counts, height, layers } = stackOf(parts);

            expect(layers).toBe(parts);
            expect(counts.size).toBe(1);
            expect(height).toBeLessThanOrEqual(6 * 0.42 + 1e-5);
        },
    );
});

describe('the scroll timeline without a plan', () => {
    it('goes from the countries straight to the horizons', () => {
        const spans = sceneSpans(LAYOUT);

        expect(spans.map(({ scene }) => scene).slice(-3)).toEqual([
            Scene.Lands,
            Scene.Horizons,
            Scene.Closing,
        ]);
        for (const [index, span] of spans.entries()) {
            const next = spans[index + 1];
            if (next) expect(next.start).toBeGreaterThan(span.end);
        }
    });
});
