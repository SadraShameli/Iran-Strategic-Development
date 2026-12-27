import { describe, expect, it } from 'vitest';

import {
    isInIran,
    landTest,
    onGlobe,
} from '~/components/front/scene/geography';
import { createNetwork } from '~/components/front/scene/network';
import { IRAN_CENTRE, TEHRAN } from '~/components/front/scene/places';
import {
    createShapes,
    LAYERS,
    PARTICLES,
    Shape,
} from '~/components/front/scene/shapes';
import {
    growthAfter,
    horizonsReached,
    momentAt,
    Scene,
    sceneSpans,
    stageProgress,
    type StoryLayout,
    valueAfter,
    wholeYearsAt,
    yearDigits,
} from '~/components/front/scene/timeline';

const LAYOUT: StoryLayout = {
    claim: { height: 2700, top: 1000 },
    closing: { height: 1000, top: 24_000 },
    cycle: { height: 1000, top: 3700 },
    horizons: { height: 5200, top: 18_800 },
    lands: { height: 7600, top: 9200 },
    plan: { height: 1300, top: 17_400 },
    school: { height: 4200, top: 4700 },
    viewport: 1000,
};

describe('the maps', () => {
    it('know Iran from its neighbours', () => {
        expect(isInIran(TEHRAN)).toBe(true);
        expect(isInIran(IRAN_CENTRE)).toBe(true);
        expect(isInIran({ latitude: 33.3, longitude: 44.4 })).toBe(false);
        expect(isInIran({ latitude: 25.2, longitude: 55.3 })).toBe(false);
    });

    it('know land from sea', () => {
        const isLand = landTest();
        expect(isLand({ latitude: 48.8, longitude: 2.3 })).toBe(true);
        expect(isLand({ latitude: 30, longitude: -40 })).toBe(false);
    });

    it('put a place on the unit globe', () => {
        expect(Math.hypot(...onGlobe(TEHRAN))).toBeCloseTo(1);
    });
});

describe('the point shapes', () => {
    const shapes = createShapes();

    it('all hold every particle with real numbers', () => {
        for (const shape of Object.values(Shape)) {
            expect(shapes[shape]).toHaveLength(PARTICLES * 4);
            expect(shapes[shape].every(Number.isFinite)).toBe(true);
        }
    });

    it('stack one layer for each part of the book', () => {
        const heights = new Set(
            Array.from(
                { length: LAYERS * 2 },
                (_, index) => shapes[Shape.Stack][index * 4 + 1],
            ),
        );
        expect(heights.size).toBe(LAYERS);
    });
});

describe('the network', () => {
    it('grows outwards from Tehran and reaches every place', () => {
        const { links, nodes } = createNetwork();
        expect(nodes[0]?.reach).toBe(0);
        expect(Math.max(...nodes.map(({ reach }) => reach))).toBe(1);
        expect(links.every(({ from, to }) => from.reach <= to.reach)).toBe(
            true,
        );
        const linked = new Set(links.flatMap(({ from, to }) => [from, to]));
        expect(linked.size).toBe(nodes.length);
    });
});

describe('the scroll timeline', () => {
    const spans = sceneSpans(LAYOUT);

    it('shows every scene once, in reading order', () => {
        expect(spans.map(({ scene }) => scene)).toEqual([
            Scene.Welcome,
            Scene.Problem,
            Scene.Cycle,
            Scene.Quiet,
            Scene.Lands,
            Scene.Plan,
            Scene.Horizons,
            Scene.Closing,
        ]);
        for (const [index, span] of spans.entries()) {
            expect(span.end).toBeGreaterThanOrEqual(span.start);
            const next = spans[index + 1];
            if (next) expect(next.start).toBeGreaterThan(span.end);
        }
    });

    it('rests on a scene and blends between two', () => {
        expect(momentAt(spans, 0)).toEqual({
            blend: 0,
            from: Scene.Welcome,
            to: Scene.Welcome,
        });
        const between = momentAt(spans, 510);
        expect(between.from).toBe(Scene.Welcome);
        expect(between.to).toBe(Scene.Problem);
        expect(between.blend).toBeCloseTo(0.5);
        expect(momentAt(spans, 1e6).to).toBe(Scene.Closing);
    });

    it('keeps the map while a hero taller than the screen is read', () => {
        const [welcome] = sceneSpans({
            ...LAYOUT,
            claim: { height: 2700, top: 1400 },
        });
        expect(welcome?.end).toBe(520);
        expect(spans[0]?.end).toBe(120);
    });

    it('measures progress through a pinned stage', () => {
        const box = { height: 3000, top: 1000 };
        expect(stageProgress(box, 1000, 0)).toBe(0);
        expect(stageProgress(box, 1000, 2000)).toBe(0.5);
        expect(stageProgress(box, 1000, 9000)).toBe(1);
    });

    it('moves the years through the three horizons', () => {
        expect([0, 0.3, 0.6, 1].map(wholeYearsAt)).toEqual([0, 10, 25, 45]);
    });

    it('names a whole year at every place of the scroll', () => {
        const years = Array.from({ length: 1001 }, (_, step) =>
            wholeYearsAt(step / 1000),
        );
        expect(years.every(Number.isInteger)).toBe(true);
        expect(years).toEqual(years.toSorted((a, b) => a - b));
    });

    it('reaches a horizon in its own year, not before', () => {
        expect([0, 9, 10, 24, 25, 44, 45].map(horizonsReached)).toEqual([
            0, 0, 1, 1, 2, 2, 3,
        ]);
    });

    it('puts a value at its stop in the year of the stop', () => {
        const stops = [0.1, 0.2, 0.4, 0.8];
        expect([0, 10, 25, 45].map((year) => valueAfter(year, stops))).toEqual(
            stops,
        );
        expect(valueAfter(35, stops)).toBeCloseTo(0.6);
        expect(growthAfter(0)).toBe(0);
        expect(growthAfter(45)).toBeGreaterThan(1);
    });

    it('rolls the digits of both calendars', () => {
        expect(yearDigits(1405)).toEqual([1, 4, 0, 5]);
        expect(yearDigits(2071)).toEqual([2, 0, 7, 1]);
        expect(yearDigits(1409.5)[2]).toBeCloseTo(0.5);
    });
});
