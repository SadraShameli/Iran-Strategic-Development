import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { bookStructure } from '~/lib/book/editing/bookStructure';
import { expectationOf } from '~/lib/book/editing/structureEdits';
import { EntryKind } from '~/lib/book/snapshot';

const structure = bookStructure(sampleSnapshot());
const nodes = structure.flatMap((node) =>
    node.kind === EntryKind.Part ? [node, ...node.children] : [node],
);

function expectationFor(key: string) {
    const node = nodes.find(
        (candidate) =>
            key ===
            (candidate.kind === EntryKind.Part
                ? `part-${String(candidate.part.number)}`
                : `${candidate.kind}-${String(candidate.kind === EntryKind.Chapter ? candidate.chapter.number : candidate.note.number)}`),
    );
    if (!node) throw new Error(`no ${key}`);
    return expectationOf(node);
}

describe('expectationOf', () => {
    it('guards a written chapter or note by its file', () => {
        expect(expectationFor('chapter-6')).toEqual({
            file: 'content/book/part-2/vision.md',
        });
        expect(expectationFor('note-1')).toEqual({
            file: 'content/book/part-1/method-note.md',
        });
    });

    it('guards a planned entry or a part by its title', () => {
        expect(expectationFor('chapter-0')).toEqual({ title: 'پیش از کاشت' });
        expect(expectationFor('part-2')).toEqual({ title: 'پشت‌بام' });
    });
});
