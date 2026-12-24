import {
    isInIran,
    landTest,
    mapGrid,
    onGlobe,
    type Point,
    type Position,
} from '~/components/front/scene/geography';
import {
    type Random,
    seededRandom,
    shuffled,
} from '~/components/front/scene/random';

export enum Shape {
    Dust = 'dust',
    Globe = 'globe',
    Map = 'map',
    Ring = 'ring',
    Stack = 'stack',
}

export const PARTICLES = 12_600;
export const LAYERS = 7;

const VALUES = 4;
const TURN = 2 * Math.PI;
const SEED = 7;
const MAP_STEP = 0.118;
const GLOBE_CANDIDATES = 36_000;
const GOLDEN_ANGLE = 137.50776;
const ANTARCTIC_LIMIT = -60;
const ACCENT = 2;
const WIDEST_LAYER = 42;
const LAYER_GAP = 0.42;
const HIGHEST_STACK = (LAYERS - 1) * LAYER_GAP;

type Particle = readonly [x: number, y: number, z: number, light: number];

export function createShapes(
    layers = LAYERS,
): Readonly<Record<Shape, Float32Array>> {
    const random = seededRandom(SEED);
    const map = shuffled(mapGrid(MAP_STEP), random);
    const land = shuffled(landParticles(), random);
    return {
        [Shape.Dust]: fill(() => dust(random)),
        [Shape.Globe]: fill((index) => land[index] ?? seaParticle(random)),
        [Shape.Map]: fill((index) => mapParticle(map, index, random)),
        [Shape.Ring]: fill((index) => ringParticle(index, random)),
        [Shape.Stack]: fill(stackParticles(layers)),
    };
}

function dust(random: Random): Particle {
    return [
        (random() - 0.5) * 2,
        (random() - 0.5) * 2,
        (random() - 0.5) * 2,
        0.12 + random() * 0.38,
    ];
}

function fill(particleAt: (index: number) => Particle): Float32Array {
    const values = new Float32Array(PARTICLES * VALUES);
    for (let index = 0; index < PARTICLES; index += 1) {
        values.set(particleAt(index), index * VALUES);
    }
    return values;
}

function landParticles(): Particle[] {
    const isLand = landTest();
    const particles: Particle[] = [];
    for (let index = 0; index < GLOBE_CANDIDATES; index += 1) {
        const latitude =
            (Math.asin(1 - (2 * (index + 0.5)) / GLOBE_CANDIDATES) * 180) /
            Math.PI;
        const longitude = ((index * GOLDEN_ANGLE) % 360) - 180;
        const place = { latitude, longitude };
        if (latitude > ANTARCTIC_LIMIT && isLand(place)) {
            particles.push([
                ...onGlobe(place),
                isInIran(place) ? ACCENT : 0.8,
            ] satisfies [...Position, number]);
        }
    }
    return particles;
}

function mapParticle(
    map: readonly Point[],
    index: number,
    random: Random,
): Particle {
    const [x, y] = map[index % map.length] ?? [0, 0];
    return [x, y, 0, index < map.length ? 0.55 + random() * 0.35 : 0];
}

function ringParticle(index: number, random: Random): Particle {
    const angle = random() * TURN;
    const spread = random() ** 2.2 * 0.17;
    const around = random() * TURN;
    const radius = 1 + Math.cos(around) * spread;
    return [
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        Math.sin(around) * spread,
        index % 9 === 0 ? 1.5 : 0.2 + 0.6 * (1 - spread / 0.17),
    ];
}

function seaParticle(random: Random): Particle {
    const y = 1 - 2 * random();
    const angle = random() * TURN;
    const radius = Math.sqrt(1 - y * y);
    return [radius * Math.cos(angle), y, radius * Math.sin(angle), 0.1];
}

function stackParticles(layers: number): (index: number) => Particle {
    const side = Math.min(
        WIDEST_LAYER,
        Math.floor(Math.sqrt(PARTICLES / layers)),
    );
    const gap = Math.min(LAYER_GAP, HIGHEST_STACK / Math.max(1, layers - 1));
    return (index) => {
        const layer = index % layers;
        const place = Math.floor(index / layers);
        const row = Math.floor(place / side);
        return [
            ((place % side) / (side - 1) - 0.5) * 2,
            ((layers - 1) / 2 - layer) * gap,
            (row / (side - 1) - 0.5) * 2,
            row < side ? 0.8 : 0,
        ];
    };
}
