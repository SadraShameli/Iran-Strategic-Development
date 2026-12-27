import type { Line, ShaderMaterial, Scene as ThreeScene } from 'three';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type FieldFrame,
    PointField,
} from '~/components/front/scene/PointField';
import { Scene } from '~/components/front/scene/timeline';

const drawn = vi.hoisted(() => ({
    compiled: Promise.resolve(),
    renders: 0,
    scene: null as null | ThreeScene,
}));

vi.mock('three', async (original) => ({
    ...(await original<object>()),
    WebGLRenderer: class {
        readonly dispose = vi.fn();
        compileAsync(): Promise<void> {
            return drawn.compiled;
        }
        render(scene: ThreeScene): void {
            drawn.renders += 1;
            drawn.scene = scene;
        }
    },
}));

const FRAME: FieldFrame = {
    calm: [],
    gaze: { latitude: 0, longitude: 0 },
    growth: 0,
    halfWidth: 8,
    isLight: false,
    isNarrow: false,
    isReduced: false,
    layer: 0,
    layerLight: 1,
    moment: { blend: 0, from: Scene.Lands, to: Scene.Lands },
    place: 0,
    pointer: { x: 0, y: 0 },
    pointerStrength: 0,
    seconds: 1 / 60,
    side: 1,
    stages: {},
    time: 0,
    turn: 0,
};

function emptyField(): PointField {
    return new PointField({} as HTMLCanvasElement, []);
}

function growthAfter(frames: number, change: Partial<FieldFrame>): number {
    const field = new PointField({} as HTMLCanvasElement, [
        { latitude: 64, longitude: 26 },
    ]);
    for (let index = 0; index < frames; index += 1) {
        field.render({ ...FRAME, ...change });
    }
    const arc = drawn.scene?.children.find(
        (child): child is Line<never, ShaderMaterial> =>
            'isLine' in child && !('isLineSegments' in child),
    );
    return Number(arc?.material.uniforms.uGrowth?.value);
}

describe('the arcs between the countries', () => {
    beforeEach(() => {
        drawn.scene = null;
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('grow as fast on every screen', () => {
        const slow = growthAfter(30, { seconds: 1 / 60 });
        const fast = growthAfter(60, { seconds: 1 / 120 });

        expect(fast).toBeCloseTo(slow, 5);
        expect(slow).toBeCloseTo(1.01 * (1 - 0.945 ** 30), 4);
    });

    it('leave only the line to the country that is shown', () => {
        expect(growthAfter(1, { isReduced: true, place: 1 })).toBe(0);
    });

    it('are there at once with reduced motion', () => {
        expect(growthAfter(1, { isReduced: true })).toBeCloseTo(1.01);
    });
});

describe('the preparation of the drawing', () => {
    const rendersAtPause: number[] = [];
    let onPause = vi.fn();

    beforeEach(() => {
        drawn.renders = 0;
        rendersAtPause.length = 0;
        onPause = vi.fn();
        vi.stubGlobal('setTimeout', (goOn: () => void) => {
            rendersAtPause.push(drawn.renders);
            onPause();
            queueMicrotask(goOn);
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        drawn.compiled = Promise.resolve();
    });

    it('waits for the shaders and leaves the page room between two shapes', async () => {
        const compiled = Promise.withResolvers<undefined>();
        drawn.compiled = compiled.promise;
        const prepared = emptyField().prepare(new AbortController().signal);
        await Promise.resolve();
        expect(rendersAtPause).toEqual([]);

        compiled.resolve(undefined);

        await expect(prepared).resolves.toBe(true);
        expect(rendersAtPause).toEqual([0, 1, 2, 3, 4]);
        expect(drawn.renders).toBe(5);
    });

    it('stops when the reader leaves', async () => {
        const abort = new AbortController();
        onPause.mockImplementation(() => {
            if (drawn.renders === 1) abort.abort();
        });

        await expect(emptyField().prepare(abort.signal)).resolves.toBe(false);
        expect(drawn.renders).toBe(1);
    });
});
