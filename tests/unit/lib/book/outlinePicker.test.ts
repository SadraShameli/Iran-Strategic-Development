import { describe, expect, it } from 'vitest';
import { shownIn } from '~tests/stubs/shownIn';
import {
    sampleSnapshot,
    translatedSnapshot,
} from '~tests/unit/components/fixtures';

import { bookStructure } from '~/lib/book/editing/bookStructure';
import {
    browseStep,
    type BrowseView,
    pickerEntries,
    pickerGroups,
    PickerMove,
    PickerPane,
    placeOf,
    searchOutline,
    searchStep,
    sectionRows,
    stepNode,
    visibleRows,
} from '~/lib/book/outlinePicker';
import { NavKind, navTree } from '~/lib/book/outlineTree';
import { Locale } from '~/lib/i18n/Locale';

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
    it('finds a translated chapter by either name and shows the translated one', () => {
        const english = navTree(
            bookStructure(shownIn(Locale.English, translatedSnapshot())),
        );

        for (const query of [
            'garden 6',
            'Chapter 6',
            'پشت‌بام سبز',
            'فصل ششم',
        ]) {
            const [hit] = searchOutline(english, query);
            expect(hit?.node.title).toBe('Garden 6');
            expect(hit?.title.map(({ text }) => text).join('')).toBe(
                'Garden 6',
            );
        }
    });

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

describe('browseStep', () => {
    const entry = CHAPTER_ON_31 ?? null;
    const allRows = sectionRows(entry);
    const [section, subsection] = allRows.map(({ node }) => node);
    if (!section || !subsection) throw new Error('no sections to browse');
    const view: BrowseView = {
        entry,
        open: new Set(),
        pane: PickerPane.Chapters,
        row: null,
        rows: visibleRows(allRows, new Set()),
    };
    const inSections: BrowseView = {
        ...view,
        pane: PickerPane.Sections,
        row: section,
    };
    const opened: BrowseView = {
        ...inSections,
        open: new Set([section.id]),
        rows: allRows,
    };

    it('walks through the chapters and forgets the section', () => {
        const [first, second] = entries;

        expect(
            browseStep(
                { ...view, entry: first ?? null },
                entries,
                PickerMove.Down,
            ),
        ).toEqual({ entryId: second?.id, rowId: null });
    });

    it('goes to the sections, opens one, and comes back the same way', () => {
        expect(browseStep(view, entries, PickerMove.Forward)).toEqual({
            pane: PickerPane.Sections,
            rowId: section.id,
        });
        expect(browseStep(inSections, entries, PickerMove.Forward)).toEqual({
            open: new Set([section.id]),
        });
        expect(browseStep(opened, entries, PickerMove.Down)).toEqual({
            rowId: subsection.id,
        });
        expect(
            browseStep(
                { ...opened, row: subsection },
                entries,
                PickerMove.Back,
            ),
        ).toEqual({ rowId: section.id });
        expect(browseStep(opened, entries, PickerMove.Back)).toEqual({
            open: new Set(),
        });
        expect(browseStep(inSections, entries, PickerMove.Back)).toEqual({
            pane: PickerPane.Chapters,
        });
    });

    it('leaves the key alone when there are no sections to go to', () => {
        expect(
            browseStep({ ...view, rows: [] }, entries, PickerMove.Forward),
        ).toBeNull();
    });
});

describe('searchStep', () => {
    it('walks through the matches and leaves the sideways keys to the text', () => {
        const hits = searchOutline(tree, 'فصل');
        const [first, second] = hits;

        expect(searchStep(hits, first?.node ?? null, PickerMove.Down)).toEqual({
            hitId: second?.node.id,
        });
        expect(
            searchStep(hits, first?.node ?? null, PickerMove.Forward),
        ).toBeNull();
    });
});
