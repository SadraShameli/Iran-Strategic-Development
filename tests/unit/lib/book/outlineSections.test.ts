import { describe, expect, it } from 'vitest';

import type { SnapshotSection } from '~/lib/book/snapshot';

import { sectionGroups, shownSection } from '~/lib/book/outlineSections';

const NONE: ReadonlySet<string> = new Set();

function section(id: string, level: number): SnapshotSection {
    return { id, level, page: 1, title: id, top: 0 };
}

const SECTIONS = [
    section('one', 2),
    section('one-a', 3),
    section('one-a-deep', 4),
    section('one-b', 3),
    section('two', 2),
];

describe('sectionGroups', () => {
    it('groups two levels and leaves deeper headings out', () => {
        expect(
            sectionGroups(SECTIONS).map(({ children, section: { id } }) => [
                id,
                children.map((child) => child.id),
            ]),
        ).toEqual([
            ['one', ['one-a', 'one-b']],
            ['two', []],
        ]);
        expect(sectionGroups([])).toEqual([]);
    });
});

describe('shownSection', () => {
    it.each([
        ['one', NONE, 'one'],
        ['one-a', NONE, 'one'],
        ['one-a-deep', NONE, 'one'],
        ['one-a', new Set(['one']), 'one-a'],
        ['one-a-deep', new Set(['one']), 'one-a'],
        ['one-b', new Set(['two']), 'one'],
        ['two', new Set(['one', 'two']), 'two'],
        ['gone', NONE, null],
        [null, NONE, null],
    ])('is for %s the nearest row that can be seen', (active, open, shown) => {
        expect(shownSection(SECTIONS, active, open)).toBe(shown);
    });
});
