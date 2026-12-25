import { type Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import {
    LOOKS,
    type SceneFrame,
    type Stage,
} from '~/components/front/scene/poses';
import { createShapes, type Shape } from '~/components/front/scene/shapes';
import { Scene } from '~/components/front/scene/timeline';

const CAMERA_DISTANCE = 5 / Math.tan((15 * Math.PI) / 180);
const SHAPES = createShapes();
const STAGED = [
    Scene.Cycle,
    Scene.Horizons,
    Scene.Lands,
    Scene.Plan,
    Scene.Welcome,
] as const;
const STAGES = [
    ['a phone', { height: 4.2, width: 4.1, x: 0, y: 1.6 }],
    ['a phone on its side', { height: 6, width: 5.2, x: 7, y: -0.6 }],
    ['a wide screen', { height: 8.4, width: 6.6, x: -3.8, y: -0.4 }],
    ['a low strip', { height: 1.6, width: 14, x: 0, y: 0.4 }],
] as const satisfies readonly (readonly [string, Stage])[];

function frameWith(scene: Scene, stage: Stage, time = 2): SceneFrame {
    return {
        gaze: { latitude: 30, longitude: 60 },
        growth: 1,
        halfWidth: 8,
        isLight: false,
        isNarrow: false,
        pointer: { x: 0, y: 0 },
        side: 1,
        stages: { [scene]: stage },
        time,
        turn: 0,
    };
}

function reachOf(shape: Shape, pose: Matrix4) {
    const values = SHAPES[shape];
    const reach = { bottom: 9, left: 9, right: -9, top: -9 };
    for (let index = 0; index < values.length; index += 4) {
        const [x = 0, y = 0, z = 0, light = 0] = values.slice(index, index + 4);
        if (light === 0) continue;
        const point = new Vector3(x, y, z).applyMatrix4(pose);
        const nearness = CAMERA_DISTANCE / (CAMERA_DISTANCE - point.z);
        reach.left = Math.min(reach.left, point.x * nearness);
        reach.right = Math.max(reach.right, point.x * nearness);
        reach.bottom = Math.min(reach.bottom, point.y * nearness);
        reach.top = Math.max(reach.top, point.y * nearness);
    }
    return reach;
}

describe.each(STAGED)('the drawing of the %s', (scene) => {
    const look = LOOKS[scene];

    it.each(STAGES)('stays inside its room on %s', (_, stage) => {
        for (const time of [2, 12, 24, 36]) {
            const frame = frameWith(scene, stage, time);
            const reach = reachOf(look.shape, look.pose(frame));
            expect(reach.left).toBeGreaterThan(stage.x - stage.width / 2);
            expect(reach.right).toBeLessThan(stage.x + stage.width / 2);
            expect(reach.bottom).toBeGreaterThan(stage.y - stage.height / 2);
            expect(reach.top).toBeLessThan(stage.y + stage.height / 2);
        }
    });

    it('is left out when there is no room for it', () => {
        const stage = { height: 0.4, width: 5, x: 0, y: 0 };
        expect(look.opacity(frameWith(scene, stage))).toBe(0);
    });
});
