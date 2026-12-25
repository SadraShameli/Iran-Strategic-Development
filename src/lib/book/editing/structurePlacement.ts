import {
    type BookLeaf,
    type BookNode,
    leafScope,
} from '~/lib/book/editing/bookStructure';
import {
    type EntryRef,
    type Placement,
    PlacementPosition,
} from '~/lib/book/editing/structureEdits';
import { EntryKind } from '~/lib/book/snapshot';

export enum MoveDirection {
    Down = 'down',
    Up = 'up',
}

export function adjacentPlacement(
    structure: readonly BookNode[],
    ref: EntryRef,
    direction: MoveDirection,
): null | Placement {
    const isUp = direction === MoveDirection.Up;
    for (const [index, node] of structure.entries()) {
        if (isSame(node, ref)) {
            return topLevelMove(structure, index, ref, isUp);
        }
        if (node.kind !== EntryKind.Part) continue;
        const child = node.children.findIndex((leaf) => isSame(leaf, ref));
        if (child === -1) continue;
        const neighbour = node.children[child + (isUp ? -1 : 1)];
        return {
            position: isUp ? PlacementPosition.Before : PlacementPosition.After,
            target: neighbour ? leafScope(neighbour) : refOf(node),
        };
    }
    return null;
}

export function findNode(
    structure: readonly BookNode[],
    ref: EntryRef,
): BookNode | undefined {
    return structure
        .flatMap((node) =>
            node.kind === EntryKind.Part ? [node, ...node.children] : [node],
        )
        .find((node) => isSame(node, ref));
}

export function refOf(node: BookNode): EntryRef {
    return node.kind === EntryKind.Part
        ? { kind: EntryKind.Part, number: node.part.number }
        : leafScope(node);
}

function isSame(node: BookLeaf | BookNode, ref: EntryRef): boolean {
    const own = refOf(node);
    return own.kind === ref.kind && own.number === ref.number;
}

function topLevelMove(
    structure: readonly BookNode[],
    index: number,
    ref: EntryRef,
    isUp: boolean,
): null | Placement {
    const neighbour = structure[index + (isUp ? -1 : 1)];
    if (!neighbour) return null;
    const position = isUp ? PlacementPosition.Before : PlacementPosition.After;
    if (neighbour.kind !== EntryKind.Part || ref.kind !== EntryKind.Chapter) {
        return { position, target: refOf(neighbour) };
    }
    const first = neighbour.children.at(0);
    return isUp || !first
        ? { part: neighbour.part.number, position: PlacementPosition.End }
        : { position: PlacementPosition.Before, target: leafScope(first) };
}
