import geography from './geography.json';

export interface Place {
    readonly latitude: number;
    readonly longitude: number;
}

export type Point = readonly [x: number, y: number];

export type Position = readonly [x: number, y: number, z: number];

const MASK_COLUMNS = 720;
const MASK_ROWS = 360;
const CELLS_PER_DEGREE = 2;
const BITS_PER_BYTE = 8;
const DEGREE = Math.PI / 180;
const MAP_HALF_SPAN = 9.7;

export const IRAN_CENTRE: Place = { latitude: 32.4, longitude: 53.7 };
export const TEHRAN: Place = { latitude: 35.7, longitude: 51.4 };

const PARALLEL_SCALE = Math.cos(IRAN_CENTRE.latitude * DEGREE);
const OUTLINE: readonly Point[] = geography.iran.map(([x = 0, y = 0]) => [
    x,
    y,
]);

export function isInIran({ latitude, longitude }: Place): boolean {
    let isInside = false;
    let previous = OUTLINE.at(-1) ?? [0, 0];
    for (const point of OUTLINE) {
        const [x, y] = point;
        const [px, py] = previous;
        if (
            y > latitude !== py > latitude &&
            longitude < ((px - x) * (latitude - y)) / (py - y) + x
        ) {
            isInside = !isInside;
        }
        previous = point;
    }
    return isInside;
}

export function landTest(): (place: Place) => boolean {
    const mask = Uint8Array.from(
        atob(geography.landMask),
        (character) => character.codePointAt(0) ?? 0,
    );
    return ({ latitude, longitude }) => {
        const column =
            Math.floor((longitude + 180) * CELLS_PER_DEGREE) % MASK_COLUMNS;
        const row = Math.min(
            MASK_ROWS - 1,
            Math.floor((90 - latitude) * CELLS_PER_DEGREE),
        );
        const cell = row * MASK_COLUMNS + column;
        const byte = mask[Math.floor(cell / BITS_PER_BYTE)] ?? 0;
        return Math.floor(byte / 2 ** (cell % BITS_PER_BYTE)) % 2 === 1;
    };
}

export function mapGrid(step: number): Point[] {
    const points: Point[] = [];
    for (let latitude = 25; latitude < 39.9; latitude += step) {
        for (
            let longitude = 44;
            longitude < 63.4;
            longitude += step / PARALLEL_SCALE
        ) {
            const place = { latitude, longitude };
            if (isInIran(place)) points.push(onMap(place));
        }
    }
    return points;
}

export function onGlobe({ latitude, longitude }: Place): Position {
    const phi = latitude * DEGREE;
    const lambda = longitude * DEGREE;
    return [
        Math.cos(phi) * Math.sin(lambda),
        Math.sin(phi),
        Math.cos(phi) * Math.cos(lambda),
    ];
}

export function onMap({ latitude, longitude }: Place): Point {
    return [
        ((longitude - IRAN_CENTRE.longitude) * PARALLEL_SCALE) / MAP_HALF_SPAN,
        (latitude - IRAN_CENTRE.latitude) / MAP_HALF_SPAN,
    ];
}
