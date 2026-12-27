import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import { identityKeys, identityOf } from '~/lib/book/editing/entryIdentity';
import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';

function everyNode(nodes: readonly BookNode[]): BookNode[] {
    return nodes.flatMap((node) =>
        node.kind === EntryKind.Part ? [node, ...node.children] : [node],
    );
}

function withChapterInsertedFirst(snapshot: BookSnapshot): BookSnapshot {
    const shifted = snapshot.chapters.map((chapter) => ({
        ...chapter,
        number: chapter.number + 1,
    }));
    return {
        ...snapshot,
        chapters: [
            {
                label: 'فصل صفر',
                number: 0,
                pages: { end: 1, start: 1 },
                part: null,
                planned: true,
                sections: [],
                title: 'درآمد تازه',
                words: 0,
            },
            ...shifted,
        ],
        entries: [
            { kind: EntryKind.Chapter, number: 0 },
            ...snapshot.entries.map((entry) =>
                entry.kind === EntryKind.Chapter
                    ? { ...entry, number: entry.number + 1 }
                    : entry,
            ),
        ],
    };
}

describe('identityOf', () => {
    const nodes = everyNode(bookStructure(sampleSnapshot()));

    it('names a written chapter or note by its file', () => {
        expect(nodes.map((node) => identityOf(node))).toEqual([
            'chapter:planned:پیش از کاشت',
            'part:خاک و آب',
            'chapter:planned:سیمای باغچه‌های شهر',
            'file:content/book/part-1/method-note.md',
            'file:content/book/part-2/vision.md',
            'part:پشت‌بام',
            'chapter:planned:برداشت محصول',
        ]);
    });
});

function visionKey(keys: ReadonlyMap<BookNode, string>): string | undefined {
    return [...keys].find(
        ([node]) =>
            node.kind === EntryKind.Chapter &&
            node.chapter.title === 'پشت‌بام سبز شهر',
    )?.[1];
}

describe('identityKeys', () => {
    it('keeps every entry on its key when another one is inserted before it', () => {
        const before = identityKeys(bookStructure(sampleSnapshot()));
        const reordered = withChapterInsertedFirst(sampleSnapshot());
        const after = identityKeys(bookStructure(reordered));

        expect(visionKey(after)).toBe(visionKey(before));
        expect(new Set(after.values()).size).toBe(after.size);
    });

    it('tells apart planned entries that share a title', () => {
        const snapshot = sampleSnapshot();
        const twins = {
            ...snapshot,
            chapters: snapshot.chapters.map((chapter) =>
                chapter.planned ? { ...chapter, title: 'به‌زودی' } : chapter,
            ),
        };

        const keys = identityKeys(bookStructure(twins)).values().toArray();

        expect(new Set(keys).size).toBe(keys.length);
    });
});
