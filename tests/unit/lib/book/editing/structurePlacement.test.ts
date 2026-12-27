import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { bookStructure } from '~/lib/book/editing/bookStructure';
import { PlacementPosition } from '~/lib/book/editing/structureEdits';
import {
    adjacentPlacement,
    MoveDirection,
} from '~/lib/book/editing/structurePlacement';
import { EntryKind } from '~/lib/book/snapshot';

const structure = bookStructure(sampleSnapshot());
const chapter = (number: number) => ({ kind: EntryKind.Chapter, number });
const part = (number: number) => ({ kind: EntryKind.Part, number });
const firstNote = () => ({ kind: EntryKind.Note, number: 1 });

function moved(
    ref: { kind: EntryKind; number: number },
    direction: MoveDirection,
) {
    return adjacentPlacement(structure, ref, direction);
}

describe('adjacentPlacement', () => {
    it('cannot move the first entry up or the last one down', () => {
        expect(moved(chapter(0), MoveDirection.Up)).toBeNull();
        expect(moved(part(2), MoveDirection.Down)).toBeNull();
    });

    it('swaps standalone entries with their neighbours', () => {
        expect(moved(chapter(6), MoveDirection.Up)).toEqual({
            position: PlacementPosition.Before,
            target: firstNote(),
        });
        expect(moved(firstNote(), MoveDirection.Down)).toEqual({
            position: PlacementPosition.After,
            target: chapter(6),
        });
    });

    it('moves a chapter into the part next to it', () => {
        expect(moved(chapter(0), MoveDirection.Down)).toEqual({
            position: PlacementPosition.Before,
            target: chapter(1),
        });
        expect(moved(chapter(6), MoveDirection.Down)).toEqual({
            position: PlacementPosition.Before,
            target: chapter(7),
        });
    });

    it('moves a chapter out of its part at either end', () => {
        expect(moved(chapter(1), MoveDirection.Up)).toEqual({
            position: PlacementPosition.Before,
            target: part(1),
        });
        expect(moved(chapter(7), MoveDirection.Down)).toEqual({
            position: PlacementPosition.After,
            target: part(2),
        });
    });

    it('keeps notes and parts at the top level', () => {
        expect(moved(firstNote(), MoveDirection.Up)).toEqual({
            position: PlacementPosition.Before,
            target: part(1),
        });
        expect(moved(part(2), MoveDirection.Up)).toEqual({
            position: PlacementPosition.Before,
            target: chapter(6),
        });
        expect(moved(part(1), MoveDirection.Down)).toEqual({
            position: PlacementPosition.After,
            target: firstNote(),
        });
    });

    it('moves a chapter after a part with no chapters into it', () => {
        const emptyPart = bookStructure({
            ...sampleSnapshot(),
            chapters: sampleSnapshot().chapters.filter(
                (entry) => entry.part !== 1,
            ),
        });

        expect(
            adjacentPlacement(emptyPart, chapter(0), MoveDirection.Down),
        ).toEqual({ part: 1, position: PlacementPosition.End });
    });

    it('knows nothing of entries that are not in the book', () => {
        expect(moved(chapter(99), MoveDirection.Up)).toBeNull();
    });
});
