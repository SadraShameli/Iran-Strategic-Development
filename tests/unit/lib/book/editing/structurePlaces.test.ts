import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import {
    type Placement,
    PlacementPosition,
} from '~/lib/book/editing/structureEdits';
import { refOf } from '~/lib/book/editing/structurePlacement';
import { BookPlaces } from '~/lib/book/editing/structurePlaces';
import { EntryKind } from '~/lib/book/snapshot';

const structure = bookStructure(sampleSnapshot());
const places = new BookPlaces(structure);
const chapter = (number: number) => ({ kind: EntryKind.Chapter, number });
const part = (number: number) => ({ kind: EntryKind.Part, number });

function nameAt(placement: Placement) {
    return places.nameOf(places.at(placement));
}

function node(kind: EntryKind, number: number): BookNode {
    const found = structure
        .flatMap((candidate) =>
            candidate.kind === EntryKind.Part
                ? [candidate, ...candidate.children]
                : [candidate],
        )
        .find((candidate) => {
            const ref = refOf(candidate);
            return ref.kind === kind && ref.number === number;
        });
    if (!found) throw new Error('not in the sample book');
    return found;
}

describe('BookPlaces', () => {
    it('knows where an entry stands', () => {
        const vision = node(EntryKind.Chapter, 6);

        expect(places.placeOf(vision)).toEqual({
            after: places.keyOf(node(EntryKind.Note, 1)),
            part: null,
        });
        expect(places.placeOf(node(EntryKind.Chapter, 7))).toEqual({
            after: null,
            part: places.keyOf(node(EntryKind.Part, 2)),
        });
    });

    it('turns a chosen place into one placement', () => {
        const second = places.keyOf(node(EntryKind.Part, 2));

        expect(places.placementOf({ after: null, part: second })).toEqual({
            position: PlacementPosition.Before,
            target: chapter(7),
        });
        expect(places.placementOf(places.endOf(second))).toEqual({
            position: PlacementPosition.After,
            target: chapter(7),
        });
        expect(places.placementOf({ after: second, part: null })).toEqual({
            position: PlacementPosition.After,
            target: part(2),
        });
    });

    it('leaves the moving entry out of the places beside it', () => {
        const only = node(EntryKind.Chapter, 7);
        const place = places.placeOf(only);

        expect(places.siblings(place, only)).toEqual([]);
        expect(places.placementOf(place, only)).toEqual({
            part: 2,
            position: PlacementPosition.End,
        });
    });

    it('names the place of a placement', () => {
        expect(nameAt({ part: 2, position: PlacementPosition.End })).toEqual({
            after: expect.any(String) as string,
            part: 'پشت‌بام',
        });
        expect(
            nameAt({
                position: PlacementPosition.Before,
                target: chapter(0),
            }),
        ).toEqual({ after: null, part: null });
        expect(
            nameAt({
                position: PlacementPosition.After,
                target: part(1),
            }),
        ).toEqual({ after: 'بخش نخست: خاک و آب', part: null });
    });

    it('knows which of two equal titles is the new one', () => {
        const prologue = places.keyOf(node(EntryKind.Chapter, 0));

        expect(places.newKey(prologue, { after: null, part: null })).toBe(
            prologue,
        );
        expect(places.newKey(prologue, places.endOf(null))).toBe(
            `${prologue}#2`,
        );
    });

    it('does not name an entry as standing after itself', () => {
        const vision = node(EntryKind.Chapter, 6);
        const place = places.at({
            position: PlacementPosition.Before,
            target: part(2),
        });

        expect(place.after).toBe(places.keyOf(vision));
        expect(places.nameOf(place, vision).after).not.toBe('پشت‌بام سبز شهر');
    });
});
