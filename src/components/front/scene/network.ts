import { mapGrid, onMap, type Point } from '~/components/front/scene/geography';
import { TEHRAN } from '~/components/front/scene/places';
import { seededRandom } from '~/components/front/scene/random';

export interface Network {
    readonly links: readonly NetworkLink[];
    readonly nodes: readonly NetworkNode[];
}

interface NetworkLink {
    readonly from: NetworkNode;
    readonly phase: number;
    readonly to: NetworkNode;
}

interface NetworkNode {
    readonly point: Point;
    readonly reach: number;
}

const SEED = 11;
const NODE_LIMIT = 92;
const ATTEMPTS = 6000;
const NODE_GAP = 0.125;
const LINKS_PER_NODE = 4;
const LINK_REACH = 0.36;
const PHASE_STEP = 0.618;
const GRID_STEP = 0.2;

export function createNetwork(): Network {
    const points = scatter();
    const [centre = [0, 0]] = points;
    const farthest = Math.max(
        ...points.map((point) => distance(point, centre)),
    );
    const nodes = points.map((point) => ({
        point,
        reach: distance(point, centre) / farthest,
    }));
    return { links: linksBetween(nodes), nodes };
}

function distance([ax, ay]: Point, [bx, by]: Point): number {
    return Math.hypot(ax - bx, ay - by);
}

function linksBetween(nodes: readonly NetworkNode[]): NetworkLink[] {
    const seen = new Set<string>();
    return nodes.flatMap((node, index) =>
        nodes
            .map((other, position) => ({
                length: distance(node.point, other.point),
                other,
                position,
            }))
            .filter(({ position }) => position !== index)
            .toSorted((a, b) => a.length - b.length)
            .slice(0, LINKS_PER_NODE)
            .flatMap(({ length, other, position }) => {
                const key = [index, position]
                    .toSorted((a, b) => a - b)
                    .join(',');
                if (length >= LINK_REACH || seen.has(key)) return [];
                seen.add(key);
                const phase = (seen.size * PHASE_STEP) % 1;
                return node.reach <= other.reach
                    ? { from: node, phase, to: other }
                    : { from: other, phase, to: node };
            }),
    );
}

function scatter(): Point[] {
    const random = seededRandom(SEED);
    const candidates = mapGrid(GRID_STEP);
    const points: Point[] = [onMap(TEHRAN)];
    for (
        let attempt = 0;
        attempt < ATTEMPTS && points.length < NODE_LIMIT;
        attempt += 1
    ) {
        const candidate = candidates[Math.floor(random() * candidates.length)];
        if (
            candidate !== undefined &&
            points.every((point) => distance(point, candidate) > NODE_GAP)
        ) {
            points.push(candidate);
        }
    }
    return points;
}
