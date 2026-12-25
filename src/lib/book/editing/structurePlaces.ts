import { type BookNode, leafEntry } from '~/lib/book/editing/bookStructure';
import { identityKeys, identityOf } from '~/lib/book/editing/entryIdentity';
import {
    type Placement,
    PlacementPosition,
} from '~/lib/book/editing/structureEdits';
import { findNode, refOf } from '~/lib/book/editing/structurePlacement';
import { entryName, entryTitle } from '~/lib/book/labels';
import { EntryKind } from '~/lib/book/snapshot';

export interface EntryPlace {
    readonly after: null | string;
    readonly part: null | string;
}

export interface PlaceName {
    readonly after: null | string;
    readonly part: null | string;
}

export class BookPlaces {
    readonly #keys: ReadonlyMap<BookNode, string>;
    readonly #nodes: ReadonlyMap<string, BookNode>;

    constructor(readonly structure: readonly BookNode[]) {
        this.#keys = identityKeys(structure);
        this.#nodes = new Map(
            Array.from(this.#keys, ([node, key]) => [key, node]),
        );
    }

    #neighbours(place: EntryPlace): readonly BookNode[] {
        if (place.part === null) return this.structure;
        const part = this.#nodes.get(place.part);
        return part?.kind === EntryKind.Part ? part.children : [];
    }

    at(placement: Placement): EntryPlace {
        if (placement.position === PlacementPosition.End) {
            const part =
                placement.part === undefined
                    ? undefined
                    : findNode(this.structure, {
                          kind: EntryKind.Part,
                          number: placement.part,
                      });
            return this.endOf(part === undefined ? null : this.keyOf(part));
        }
        const target = findNode(this.structure, placement.target);
        if (target === undefined) return this.endOf(null);
        return placement.position === PlacementPosition.After
            ? { ...this.placeOf(target), after: this.keyOf(target) }
            : this.placeOf(target);
    }

    endOf(part: null | string, moving: BookNode | null = null): EntryPlace {
        const last = this.siblings({ after: null, part }, moving).at(-1);
        return { after: last === undefined ? null : this.keyOf(last), part };
    }

    find(key: null | string): BookNode | null {
        return key === null ? null : (this.#nodes.get(key) ?? null);
    }

    keyOf(node: BookNode): string {
        return this.#keys.get(node) ?? '';
    }

    nameOf(place: EntryPlace, moving: BookNode | null = null): PlaceName {
        const after = this.find(place.after);
        if (after !== null && after === moving) {
            return this.nameOf(this.placeOf(after), moving);
        }
        const part = this.find(place.part);
        return {
            after: after === null ? null : nameBeside(after, moving),
            part: part === null ? null : titleOf(part),
        };
    }

    newKey(identity: string, place: EntryPlace): string {
        const before = this.find(place.after) ?? this.find(place.part);
        const nodes = [...this.#keys.keys()];
        const isPast = place.after !== null && before?.kind === EntryKind.Part;
        const end =
            before === null
                ? 0
                : nodes.indexOf(before) +
                  1 +
                  (isPast ? before.children.length : 0);
        const same = nodes
            .slice(0, end)
            .filter((node) => identityOf(node) === identity).length;
        return same === 0 ? identity : `${identity}#${String(same + 1)}`;
    }

    placementOf(place: EntryPlace, moving: BookNode | null = null): Placement {
        const after = this.find(place.after);
        if (after !== null) {
            return { position: PlacementPosition.After, target: refOf(after) };
        }
        const [first] = this.siblings(place, moving);
        if (first !== undefined) {
            return { position: PlacementPosition.Before, target: refOf(first) };
        }
        const part = this.find(place.part);
        return part?.kind === EntryKind.Part
            ? { part: part.part.number, position: PlacementPosition.End }
            : { position: PlacementPosition.End };
    }

    placeOf(node: BookNode): EntryPlace {
        const part = this.structure.find(
            (candidate) =>
                candidate.kind === EntryKind.Part &&
                candidate.children.some((child) => child === node),
        );
        const place = {
            after: null,
            part: part === undefined ? null : this.keyOf(part),
        };
        const neighbours = this.#neighbours(place);
        const before = neighbours[neighbours.indexOf(node) - 1];
        return {
            ...place,
            after: before === undefined ? null : this.keyOf(before),
        };
    }

    siblings(
        place: EntryPlace,
        moving: BookNode | null = null,
    ): readonly BookNode[] {
        return this.#neighbours(place).filter((node) => node !== moving);
    }
}

export function nameOf(node: BookNode): string {
    return entryName(
        node.kind === EntryKind.Part ? node.part : leafEntry(node),
    );
}

export function titleOf(node: BookNode): string {
    return node.kind === EntryKind.Part
        ? node.part.title
        : entryTitle(leafEntry(node));
}

function nameBeside(node: BookNode, moving: BookNode | null): string {
    return node.kind === EntryKind.Part && moving?.kind !== EntryKind.Part
        ? nameOf(node)
        : titleOf(node);
}
