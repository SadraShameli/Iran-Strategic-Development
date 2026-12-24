import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

import type { Place } from '~/components/front/scene/geography';

import { clamp } from '~/components/front/scene/easing';
import { Shape } from '~/components/front/scene/shapes';
import { Scene } from '~/components/front/scene/timeline';

export interface PointerPlace {
    readonly x: number;
    readonly y: number;
}

export interface SceneFrame {
    readonly cycleBox: null | StageBox;
    readonly gaze: Place;
    readonly growth: number;
    readonly halfWidth: number;
    readonly heroEnd: number;
    readonly isLight: boolean;
    readonly isNarrow: boolean;
    readonly pointer: PointerPlace;
    readonly side: number;
    readonly time: number;
    readonly turn: number;
}

export interface SceneLook {
    readonly growth: (frame: SceneFrame) => null | number;
    readonly kind: readonly [map: number, globe: number, stack: number];
    readonly nodes: number;
    readonly opacity: (frame: SceneFrame) => number;
    readonly pose: (frame: SceneFrame) => Matrix4;
    readonly shape: Shape;
}

type Placement = readonly [
    x: number,
    y: number,
    z: number,
    pitch: number,
    yaw: number,
    scale: number,
];

interface StageBox {
    readonly centre: number;
    readonly height: number;
}

const DEGREE = Math.PI / 180;
const SIXTH_TURN = Math.PI / 3;
const HALF_HEIGHT = 5;
const FULL_GROWTH = 1.3;
const NO_GROWTH = -1;
const PLAIN = [0, 0, 0] as const;
const MAP = [1, 0, 0] as const;
const GLOBE = [0, 1, 0] as const;
const STACK = [0, 0, 1] as const;

export const LOOKS: Readonly<Record<Scene, SceneLook>> = {
    [Scene.Closing]: {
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
        growth: () => null,
        kind: PLAIN,
        nodes: 0,
        opacity: () => 0.95,
        pose: ({ cycleBox, halfWidth, pointer: { x, y }, time, turn }) =>
            placed([
                0,
                clamp((1 - (cycleBox?.centre ?? 0.5) * 2) * HALF_HEIGHT, -3, 3),
                0,
                -0.22 + y * 0.1,
                0.18 * Math.sin(time * 0.2) + x * 0.14,
                Math.min(halfWidth * 0.88, (cycleBox?.height ?? 0.6) * 4.45),
            ]).multiply(new Matrix4().makeRotationZ(-turn * SIXTH_TURN)),
        shape: Shape.Ring,
    },
    [Scene.Horizons]: {
        growth: ({ growth }) => growth,
        kind: MAP,
        nodes: 1,
        opacity: () => 0.6,
        pose: ({ halfWidth, isNarrow, pointer: { x, y }, time }) =>
            placed([
                0,
                isNarrow ? -0.2 : -0.1,
                0,
                -0.72 + y * 0.05,
                Math.sin(time * 0.13) * 0.13 + x * 0.12,
                isNarrow ? Math.min(halfWidth * 1.12, 3) : 3.7,
            ]),
        shape: Shape.Map,
    },
    [Scene.Lands]: {
        growth: () => null,
        kind: GLOBE,
        nodes: 0,
        opacity: () => 1,
        pose: ({
            gaze: { latitude, longitude },
            halfWidth,
            isNarrow,
            pointer: { x, y },
            side,
        }) => {
            const scale = isNarrow
                ? Math.min(halfWidth * 0.86, 2.35)
                : Math.min(3.75, halfWidth * 0.46);
            return new Matrix4()
                .makeTranslation(
                    isNarrow ? 0 : halfWidth * 0.47 * side,
                    isNarrow ? 2.1 : -0.2,
                    0,
                )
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
                3.4,
            ]),
        shape: Shape.Map,
    },
    [Scene.Plan]: {
        growth: () => null,
        kind: STACK,
        nodes: 0,
        opacity: ({ isNarrow }) => (isNarrow ? 0 : 0.85),
        pose: ({ halfWidth, isNarrow, pointer: { x, y }, side, time }) =>
            placed([
                isNarrow ? 0 : halfWidth * 0.52 * side,
                -0.2,
                0,
                0.46 + y * 0.06,
                -side * 0.78 + Math.sin(time * 0.14) * 0.12 + x * 0.14,
                Math.min(2.15, halfWidth * 0.26),
            ]),
        shape: Shape.Stack,
    },
    [Scene.Problem]: {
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
        growth: () => null,
        kind: PLAIN,
        nodes: 0,
        opacity: () => 0.3,
        pose: ({ pointer: { x }, time }) =>
            placed([0, 0, -2, 0.2, time * 0.02 + x * 0.15, 11]),
        shape: Shape.Dust,
    },
    [Scene.Welcome]: {
        growth: () => NO_GROWTH,
        kind: MAP,
        nodes: 0.75,
        opacity: () => 0.95,
        pose: ({ halfWidth, heroEnd, isNarrow, pointer: { x, y }, time }) =>
            placed([
                0,
                Math.min(
                    isNarrow ? -2.35 : -3.35,
                    (1 - heroEnd * 2) * HALF_HEIGHT - (isNarrow ? 1.75 : 2.2),
                ),
                0,
                (isNarrow ? -1 : -1.13) + y * 0.05,
                Math.sin(time * 0.16) * 0.1 + x * 0.12,
                isNarrow
                    ? Math.max(halfWidth * 1.28, 3)
                    : Math.min(halfWidth * 0.7, 5.8),
            ]),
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

function placed([x, y, z, pitch, yaw, scale]: Placement): Matrix4 {
    return new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ')),
        new Vector3(scale, scale, scale),
    );
}
