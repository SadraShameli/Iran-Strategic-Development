import { describe, expect, it } from 'vitest';

import { bookStructure } from '~/lib/book/editing/bookStructure';
import {
    pickerEntries,
    pickerGroups,
    placeOf,
    searchOutline,
    sectionRows,
    stepNode,
    visibleRows,
} from '~/lib/book/outlinePicker';
import { NavKind, navTree } from '~/lib/book/outlineTree';

import { sampleSnapshot } from '../../components/fixtures';

const tree = navTree(bookStructure(sampleSnapshot()));
const entries = pickerEntries(tree);

const CHAPTER_ON_31 = entries.findLast((entry) => entry.page <= 31);

describe('pickerGroups', () => {
    it('keeps the book order and puts chapters under their part', () => {
        const groups = pickerGroups(tree);

        expect(groups.map((group) => group.part?.kind ?? null)).toEqual([
            null,
            NavKind.Part,
            null,
            NavKind.Part,
        ]);
        expect(groups.flatMap((group) => group.entries)).toEqual(entries);
        expect(
            groups.every((group) =>
                group.entries.every((entry) => entry.kind !== NavKind.Part),
            ),
        ).toBe(true);
    });
});

describe('sectionRows', () => {
    it('lists the sections of an entry with their subsections indented', () => {
        const chapter = CHAPTER_ON_31;
        const rows = sectionRows(chapter ?? null);

        expect(rows.map((row) => [row.depth, row.node.title])).toEqual([
            [0, 'آغاز فصل'],
            [1, 'پشت‌بام'],
        ]);
        expect(sectionRows(null)).toEqual([]);
    });

    it('shows subsections only under open sections', () => {
        const rows = sectionRows(CHAPTER_ON_31 ?? null);
        const parent = rows.find((row) => row.depth === 1)?.parent;

        expect(
            visibleRows(rows, new Set()).every((row) => row.depth === 0),
        ).toBe(true);
        expect(
            visibleRows(rows, new Set(parent ? [parent.id] : [])),
        ).toHaveLength(rows.length);
    });
});

describe('placeOf', () => {
    it('finds the entry and the deepest heading on or before the page', () => {
        const place = placeOf(tree, 31);

        expect(place.entry).toBe(CHAPTER_ON_31);
        expect(place.section?.title).toBe('پشت‌بام');
    });

    it('has no place before a page is known', () => {
        expect(placeOf(tree, null)).toEqual({ entry: null, section: null });
    });
});

describe('stepNode', () => {
    it('moves through a list and stops at its ends', () => {
        const [first, second] = entries;

        expect(stepNode(entries, null, 1)).toBe(first);
        expect(stepNode(entries, first?.id ?? null, 1)).toBe(second);
        expect(stepNode(entries, first?.id ?? null, -1)).toBe(first);
        expect(stepNode(entries, entries.at(-1)?.id ?? null, 1)).toBe(
            entries.at(-1),
        );
        expect(stepNode([], null, 1)).toBeNull();
    });
});

describe('searchOutline', () => {
    it('finds headings at every level, with the path that leads to them', () => {
        const hit = searchOutline(tree, 'پشت').find(
            ({ node }) => node.kind === NavKind.Subsection,
        );

        expect(hit?.node.kind).toBe(NavKind.Subsection);
        expect(hit?.path.map((node) => node.title)).toEqual([
            CHAPTER_ON_31?.title,
            'آغاز فصل',
        ]);
        expect(hit?.title.filter((segment) => segment.match)).not.toEqual([]);
    });

    it('treats Arabic and Persian letters alike', () => {
        expect(
            searchOutline(tree, 'سيماي').map((hit) => hit.node.title),
        ).toEqual(searchOutline(tree, 'سیمای').map((hit) => hit.node.title));
        expect(searchOutline(tree, 'سیمای')).not.toEqual([]);
    });

    it('finds a chapter by its number', () => {
        const hits = searchOutline(tree, '7');

        expect(hits[0]?.node.kind).toBe(NavKind.Chapter);
        expect(hits[0]?.node.scope?.number).toBe(7);
    });

    it('finds nothing for an empty query', () => {
        expect(searchOutline(tree, ' '.repeat(3))).toEqual([]);
    });
});
