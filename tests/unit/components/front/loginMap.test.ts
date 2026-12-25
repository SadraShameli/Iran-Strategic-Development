import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { LOOKS } from '~/components/front/scene/poses';
import { createShapes, Shape } from '~/components/front/scene/shapes';
import { Scene } from '~/components/front/scene/timeline';

const MAP = createShapes()[Shape.Map];
const HALF_HEIGHT = 5;

function mapOn(width: number, height: number, side: number) {
    const halfWidth = (HALF_HEIGHT * width) / height;
    const pose = LOOKS[Scene.Login].pose({
        gaze: { latitude: 0, longitude: 0 },
        growth: 1,
        halfWidth,
        isLight: false,
        isNarrow: false,
        pointer: { x: 0, y: 0 },
        side,
        stages: {},
        time: 0,
        turn: 0,
    });
    const across: number[] = [];
    for (let index = 0; index < MAP.length; index += 4) {
        if ((MAP[index + 3] ?? 0) === 0) continue;
        const point = new Vector3(MAP[index], MAP[index + 1], 0);
        across.push(point.applyMatrix4(pose).x * side);
    }
    return { end: Math.max(...across), halfWidth, start: Math.min(...across) };
}

describe('the map beside the login', () => {
    it.each([
        [1024, 1100],
        [1024, 1366],
        [1024, 600],
        [1440, 900],
    ])('stays whole in its half at %i by %i', (width, height) => {
        for (const side of [1, -1]) {
            const { end, halfWidth, start } = mapOn(width, height, side);
            expect(start).toBeGreaterThan(halfWidth * 0.05);
            expect(end).toBeLessThan(halfWidth * 0.95);
        }
    });

    it('keeps its size where there is room', () => {
        const { end, start } = mapOn(1440, 900, 1);
        const wide = mapOn(1920, 1080, 1);

        expect(end - start).toBeCloseTo(wide.end - wide.start);
    });
});
