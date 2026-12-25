import type { BookNode } from '~/lib/book/editing/bookStructure';

import {
    expectationOf,
    type ManifestGuard,
} from '~/lib/book/editing/structureEdits';
import { BookPlaces } from '~/lib/book/editing/structurePlaces';

export interface FrozenTarget extends ManifestGuard {
    readonly identity: null | string;
    readonly node: BookNode | null;
    readonly places: BookPlaces;
}

export function freeze(
    node: BookNode | null,
    structure: readonly BookNode[],
    manifestSha: string,
): FrozenTarget {
    const places = new BookPlaces(structure);
    return {
        expect: node ? expectationOf(node) : {},
        identity: node && places.keyOf(node),
        manifestSha,
        node,
        places,
    };
}
