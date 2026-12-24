import { describe, expect, it } from 'vitest';

import type { SnapshotChapter, SnapshotPart } from '~/lib/book/snapshot';

import { partProgress } from '~/lib/book/overview/partProgress';

const SOIL: SnapshotPart = {
    label: 'بخش نخست',
    number: 1,
    page: 2,
    title: 'خاک و آب',
};
const EMPTY: SnapshotPart = {
    label: 'بخش دوم',
    number: 2,
    page: 9,
    title: 'پشت‌بام',
};

function chapter(
    number: number,
    part: null | number,
    isPlanned = false,
): SnapshotChapter {
    return {
        label: `فصل ${String(number)}`,
        number,
        pages: { end: number, start: number },
        part,
        planned: isPlanned,
        sections: [],
        title: '',
        words: 0,
    };
}

describe('partProgress', () => {
    it('counts the written and planned chapters of each part', () => {
        expect(
            partProgress({
                chapters: [chapter(1, 1), chapter(2, 1, true), chapter(3, 1)],
                parts: [SOIL],
            }),
        ).toEqual([
            { key: 'part-1', part: SOIL, planned: 1, total: 3, written: 2 },
        ]);
    });

    it('puts chapters outside the parts last, also when their part is unknown', () => {
        expect(
            partProgress({
                chapters: [
                    chapter(0, null, true),
                    chapter(1, 1),
                    chapter(2, 7),
                ],
                parts: [SOIL],
            }).map(({ key, planned, written }) => [key, planned, written]),
        ).toEqual([
            ['part-1', 0, 1],
            ['outside', 1, 1],
        ]);
    });

    it('leaves out parts without chapters', () => {
        expect(
            partProgress({
                chapters: [chapter(1, 1)],
                parts: [SOIL, EMPTY],
            }).map(({ key }) => key),
        ).toEqual(['part-1']);
    });

    it('has nothing to compare in a book without parts', () => {
        expect(
            partProgress({ chapters: [chapter(1, null)], parts: [] }),
        ).toEqual([]);
    });
});
