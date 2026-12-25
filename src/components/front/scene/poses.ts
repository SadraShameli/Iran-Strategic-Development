import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

import type { Place } from '~/components/front/scene/geography';

import { Shape } from '~/components/front/scene/shapes';
import { Scene } from '~/components/front/scene/timeline';

export interface PointerPlace {
    readonly x: number;
    readonly y: number;
}

export interface SceneFrame {
    readonly gaze: Place;
    readonly growth: number;
    readonly halfWidth: number;
    readonly isLight: boolean;
    readonly isNarrow: boolean;
    readonly pointer: PointerPlace;
    readonly side: number;
    readonly stages: Readonly<Partial<Record<Scene, Stage>>>;
    readonly time: number;
    readonly turn: number;
}

export interface SceneLook {
    readonly crowdedBelow: number;
    readonly growth: (frame: SceneFrame) => null | number;
    readonly kind: readonly [map: number, globe: number, stack: number];
    readonly nodes: number;
    readonly opacity: (frame: SceneFrame) => number;
    readonly pose: (frame: SceneFrame) => Matrix4;
    readonly shape: Shape;
}

export interface Stage {
    readonly height: number;
    readonly width: number;
    readonly x: number;
    readonly y: number;
}

type Placement = readonly [
    x: number,
    y: number,
    z: number,
    pitch: number,
    yaw: number,
    scale: number,
];

const DEGREE = Math.PI / 180;
const SIXTH_TURN = Math.PI / 3;
const HALF_HEIGHT = 5;
const FULL_GROWTH = 1.3;
const NEVER = 0;
const SMALLEST_STAGE = 0.6;
const GLOBE_SIZE = 2.28;
const MAP_WIDTH = 2.1;
const MAP_HEIGHT = 1.42;
const RING_SIZE = 2.54;
const LYING_MAP = { height: 1.08, lift: 0.08, pitch: -1.12 };
const STANDING_MAP = { height: 1.44, lift: 0.06, pitch: -0.75 };
const STRIP = 2.2;
const STACK_WIDTH = 4;
const STACK_HEIGHT = 3.9;
const NO_GROWTH = -1;
const PLAIN = [0, 0, 0] as const;
const MAP = [1, 0, 0] as const;
const GLOBE = [0, 1, 0] as const;
const STACK = [0, 0, 1] as const;

export const LOOKS: Readonly<Record<Scene, SceneLook>> = {
    [Scene.Closing]: {
        crowdedBelow: NEVER,
        growth: () => FULL_GROWTH,
        kind: MAP,
        nodes: 1,
        opacity: () => 0.34,
        pose: ({ halfWidth, isNarrow, pointer: { x, y }, time }) =>
            placed([
                0,
                0.1,
                -1,
                -0.86 + y * 0.05,
                Math.sin(time * 0.1) * 0.2 + x * 0.1,
                isNarrow ? halfWidth * 1.7 : Math.min(halfWidth * 0.7, 5.6),
            ]),
        shape: Shape.Map,
    },
    [Scene.Cycle]: {
        crowdedBelow: NEVER,
        growth: () => null,
        kind: PLAIN,
        nodes: 0,
        opacity: (frame) => (hasRoom(frame, Scene.Cycle) ? 0.95 : 0),
        pose: (frame) => {
            const {
                pointer: { x, y },
                time,
                turn,
            } = frame;
            const stage = stageOf(frame, Scene.Cycle);
            return placed([
                stage.x,
                stage.y,
                0,
                -0.22 + y * 0.1,
                0.18 * Math.sin(time * 0.2) + x * 0.14,
                Math.min(stage.width, stage.height) / RING_SIZE,
            ]).multiply(new Matrix4().makeRotationZ(-turn * SIXTH_TURN));
        },
        shape: Shape.Ring,
    },
    [Scene.Horizons]: {
        crowdedBelow: 200,
        growth: ({ growth }) => growth,
        kind: MAP,
        nodes: 1,
        opacity: (frame) => (hasRoom(frame, Scene.Horizons) ? 0.6 : 0),
        pose: (frame) => {
            const {
                pointer: { x, y },
                time,
            } = frame;
            const stage = stageOf(frame, Scene.Horizons);
            return placed([
                stage.x,
                stage.y,
                0,
                -0.72 + y * 0.05,
                Math.sin(time * 0.13) * 0.13 + x * 0.12,
                Math.min(stage.width / MAP_WIDTH, stage.height / MAP_HEIGHT),
            ]);
        },
        shape: Shape.Map,
    },
    [Scene.Lands]: {
        crowdedBelow: 150,
        growth: () => null,
        kind: GLOBE,
        nodes: 0,
        opacity: (frame) => (hasRoom(frame, Scene.Lands) ? 1 : 0),
        pose: (frame) => {
            const {
                gaze: { latitude, longitude },
                pointer: { x, y },
            } = frame;
            const stage = stageOf(frame, Scene.Lands);
            const scale = Math.min(stage.width, stage.height) / GLOBE_SIZE;
            return new Matrix4()
                .makeTranslation(stage.x, stage.y, 0)
                .multiply(
                    new Matrix4().makeRotationX(
                        latitude * DEGREE * 0.75 + y * 0.06,
                    ),
                )
                .multiply(
                    new Matrix4().makeRotationY(-longitude * DEGREE + x * 0.1),
                )
                .scale(new Vector3(scale, scale, scale));
        },
        shape: Shape.Globe,
    },
    [Scene.Login]: {
        crowdedBelow: NEVER,
        growth: () => FULL_GROWTH,
        kind: MAP,
        nodes: 1,
        opacity: ({ isNarrow }) => (isNarrow ? 0 : 0.8),
        pose: ({ halfWidth, pointer: { x, y }, side, time }) =>
            placed([
                halfWidth * 0.5 * side,
                0.1,
                0,
                -0.62 + y * 0.05,
                Math.sin(time * 0.13) * 0.16 + x * 0.12,
                Math.min(3.4, halfWidth * 0.48),
            ]),
        shape: Shape.Map,
    },
    [Scene.Plan]: {
        crowdedBelow: 150,
        growth: () => null,
        kind: STACK,
        nodes: 0,
        opacity: (frame) => (hasRoom(frame, Scene.Plan) ? 0.85 : 0),
        pose: (frame) => {
            const {
                pointer: { x, y },
                side,
                time,
            } = frame;
            const stage = stageOf(frame, Scene.Plan);
            return placed([
                stage.x,
                stage.y,
                0,
                0.46 + y * 0.06,
                -side * 0.78 + Math.sin(time * 0.14) * 0.12 + x * 0.14,
                Math.min(
                    stage.width / STACK_WIDTH,
                    stage.height / STACK_HEIGHT,
                ),
            ]);
        },
        shape: Shape.Stack,
    },
    [Scene.Problem]: {
        crowdedBelow: NEVER,
        growth: () => null,
        kind: PLAIN,
        nodes: 0,
        opacity: () => 0.75,
        pose: ({ pointer: { x, y }, time }) =>
            placed([
                0,
                0,
                -2,
                Math.sin(time * 0.05) * 0.2 + y * 0.1,
                time * 0.03 + x * 0.2,
                11,
            ]),
        shape: Shape.Dust,
    },
    [Scene.Quiet]: {
        crowdedBelow: NEVER,
        growth: () => null,
        kind: PLAIN,
        nodes: 0,
        opacity: () => 0.3,
        pose: ({ pointer: { x }, time }) =>
            placed([0, 0, -2, 0.2, time * 0.02 + x * 0.15, 11]),
        shape: Shape.Dust,
    },
    [Scene.Welcome]: {
        crowdedBelow: 100,
        growth: () => NO_GROWTH,
        kind: MAP,
        nodes: 0.75,
        opacity: (frame) => (hasRoom(frame, Scene.Welcome) ? 0.95 : 0),
        pose: (frame) => {
            const {
                pointer: { x, y },
                time,
            } = frame;
            const stage = stageOf(frame, Scene.Welcome);
            const { height, lift, pitch } =
                stage.width > stage.height * STRIP ? LYING_MAP : STANDING_MAP;
            const scale = Math.min(
                stage.width / MAP_WIDTH,
                stage.height / height,
            );
            return placed([
                stage.x,
                stage.y + scale * lift,
                0,
                pitch + y * 0.05,
                Math.sin(time * 0.16) * 0.1 + x * 0.12,
                scale,
            ]);
        },
        shape: Shape.Map,
    },
};

export function blendedPose(
    from: Matrix4,
    to: Matrix4,
    amount: number,
): Matrix4 {
    const blended = new Matrix4();
    blended.elements = from.elements.map(
        (value, index) =>
            value + ((to.elements[index] ?? value) - value) * amount,
    ) as Matrix4['elements'];
    return blended;
}

function hasRoom(frame: SceneFrame, scene: Scene): boolean {
    const { height, width } = stageOf(frame, scene);
    return Math.min(height, width) >= SMALLEST_STAGE;
}

function placed([x, y, z, pitch, yaw, scale]: Placement): Matrix4 {
    return new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ')),
        new Vector3(scale, scale, scale),
    );
}

function stageOf({ halfWidth, stages }: SceneFrame, scene: Scene): Stage {
    return (
        stages[scene] ?? {
            height: 2 * HALF_HEIGHT,
            width: 2 * halfWidth,
            x: 0,
            y: 0,
        }
    );
}
