import { describe, expect, it } from 'vitest';

import { chapterLengths } from '~/lib/book/overview/chapterLengths';
import { EntryKind, type SnapshotChapter } from '~/lib/book/snapshot';

function chapter(
    number: number,
    overrides: Partial<SnapshotChapter> = {},
): SnapshotChapter {
    return {
        label: `فصل ${String(number)}`,
        number,
        pages: { end: number + 4, start: number },
        part: null,
        planned: false,
        sections: [],
        title: `گلدان ${String(number)}`,
        words: number * 100,
        ...overrides,
    };
}

const NOTE = {
    label: 'یادداشت',
    number: 1,
    pages: { end: 9, start: 9 },
    planned: false,
    sections: [],
    title: 'بذر',
    words: 50,
};

describe('chapterLengths', () => {
    it('lists the written chapters in book order, inside parts and outside them', () => {
        const lengths = chapterLengths({
            chapters: [
                chapter(1, { part: 1 }),
                chapter(2, { part: 1 }),
                chapter(3),
            ],
            entries: [
                { kind: EntryKind.Chapter, number: 3 },
                { kind: EntryKind.Note, number: 1 },
                { kind: EntryKind.Part, number: 1 },
            ],
            notes: [NOTE],
            parts: [{ label: 'بخش نخست', number: 1, page: 1, title: 'خاک' }],
        });

        expect(lengths.map(({ key }) => key)).toEqual([
            'chapter-3',
            'chapter-1',
            'chapter-2',
        ]);
        expect(lengths[0]).toEqual({
            key: 'chapter-3',
            label: 'فصل 3',
            pages: { end: 7, start: 3 },
            scope: { kind: EntryKind.Chapter, number: 3 },
            title: 'گلدان 3',
            words: 300,
        });
    });

    it('leaves out planned chapters and names an untitled one by its label', () => {
        const lengths = chapterLengths({
            chapters: [
                chapter(1, { planned: true }),
                chapter(2, { title: '' }),
            ],
            entries: [],
            notes: [],
            parts: [],
        });

        expect(lengths.map(({ title }) => title)).toEqual(['فصل 2']);
    });
});
