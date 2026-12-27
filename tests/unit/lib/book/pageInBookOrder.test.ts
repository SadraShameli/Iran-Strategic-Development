import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { bookLeaves, bookStructure } from '~/lib/book/editing/bookStructure';
import { pageInBookOrder } from '~/lib/book/editing/pageInBookOrder';
import { EntryKind } from '~/lib/book/snapshot';

const sample = sampleSnapshot();
const [part] = sample.parts;
if (!part) throw new Error('the sample book has no part');
const EMPTY_PART = 9;
const structure = bookStructure({
    ...sample,
    entries: [...sample.entries, { kind: EntryKind.Part, number: EMPTY_PART }],
    parts: [...sample.parts, { ...part, number: EMPTY_PART }],
});
const leaves = bookLeaves(structure);

function partsOn(from: number, to: number, hasEmptyParts = true): number[] {
    return pageInBookOrder(
        structure,
        new Set(leaves.slice(from, to)),
        hasEmptyParts,
    ).flatMap((node) => (node.kind === EntryKind.Part ? node.part.number : []));
}

describe('pageInBookOrder', () => {
    it('keeps an empty part on the page that ends the book', () => {
        expect(partsOn(0, leaves.length)).toEqual([1, 2, EMPTY_PART]);
        expect(partsOn(0, 1)).not.toContain(EMPTY_PART);
        expect(partsOn(leaves.length - 1, leaves.length)).toContain(EMPTY_PART);
    });

    it('hides empty parts while the list is narrowed', () => {
        expect(partsOn(0, leaves.length, false)).toEqual([1, 2]);
    });
});
