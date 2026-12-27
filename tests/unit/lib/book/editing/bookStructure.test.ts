import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import {
    bookGroups,
    bookLeaves,
    bookStructure,
    findLeaf,
    leafEntry,
    leafKey,
    leafScope,
    scopeKey,
} from '~/lib/book/editing/bookStructure';
import { EntryKind } from '~/lib/book/snapshot';

const snapshot = sampleSnapshot();

function shape(nodes: ReturnType<typeof bookStructure>): string[] {
    return nodes.map((node) =>
        node.kind === EntryKind.Part
            ? `part ${String(node.part.number)} [${node.children.map(leafKey).join(', ')}]`
            : leafKey(node),
    );
}

describe('bookStructure', () => {
    it('follows the book order, nesting chapters under their parts', () => {
        expect(shape(bookStructure(snapshot))).toEqual([
            'chapter-0',
            'part 1 [chapter-1]',
            'note-1',
            'chapter-6',
            'part 2 [chapter-7]',
        ]);
    });

    it('never drops a chapter or note the order does not mention', () => {
        const structure = bookStructure({
            ...snapshot,
            entries: [{ kind: EntryKind.Part, number: 1 }],
        });

        expect(shape(structure)).toEqual([
            'part 1 [chapter-1]',
            'chapter-0',
            'chapter-6',
            'chapter-7',
            'note-1',
        ]);
    });

    it('keeps an empty part as a heading with no children', () => {
        const structure = bookStructure({
            ...snapshot,
            chapters: snapshot.chapters.filter((chapter) => chapter.part !== 2),
        });

        expect(shape(structure).at(-1)).toBe('part 2 []');
    });

    it('scales to a book with many more chapters', () => {
        const chapters = Array.from({ length: 120 }, (_, number) => ({
            ...snapshot.chapters[1],
            label: `فصل ${String(number)}`,
            number,
            pages: { end: number + 1, start: number + 1 },
            part: 1,
            planned: true,
            sections: [],
            title: '',
            words: 0,
        }));
        const structure = bookStructure({
            ...snapshot,
            chapters,
            entries: [{ kind: EntryKind.Part, number: 1 }],
            notes: [],
        });

        expect(bookLeaves(structure)).toHaveLength(120);
    });
});

describe('bookGroups', () => {
    it('gathers loose chapters and notes between parts into groups', () => {
        expect(
            bookGroups(bookStructure(snapshot)).map(
                ({ leaves, part }) =>
                    `${part ? `part ${String(part.number)}` : 'loose'} [${leaves.map(leafKey).join(', ')}]`,
            ),
        ).toEqual([
            'loose [chapter-0]',
            'part 1 [chapter-1]',
            'loose [note-1, chapter-6]',
            'part 2 [chapter-7]',
        ]);
    });

    it('keys every group so lists can render them', () => {
        expect(
            bookGroups(bookStructure(snapshot)).map(({ key }) => key),
        ).toEqual(['loose-chapter-0', 'part-1', 'loose-note-1', 'part-2']);
    });

    it('returns no groups for an empty book', () => {
        expect(bookGroups([])).toEqual([]);
    });
});

describe('book leaves', () => {
    const leaves = bookLeaves(bookStructure(snapshot));

    it('lists chapters and notes in reading order', () => {
        expect(leaves.map(leafKey)).toEqual([
            'chapter-0',
            'chapter-1',
            'note-1',
            'chapter-6',
            'chapter-7',
        ]);
    });

    it('finds chapter zero and notes by scope', () => {
        const zero = findLeaf(leaves, { kind: EntryKind.Chapter, number: 0 });
        const note = findLeaf(leaves, { kind: EntryKind.Note, number: 1 });

        expect(zero && leafEntry(zero).label).toBe('فصل صفر');
        expect(note && leafScope(note)).toEqual({
            kind: EntryKind.Note,
            number: 1,
        });
        expect(
            findLeaf(leaves, { kind: EntryKind.Note, number: 9 }),
        ).toBeUndefined();
    });

    it('keys a scope the same way as its leaf', () => {
        expect(leaves.map((leaf) => scopeKey(leafScope(leaf)))).toEqual(
            leaves.map(leafKey),
        );
        expect(scopeKey({ kind: EntryKind.Chapter, number: 0 })).toBe(
            'chapter-0',
        );
    });
});
