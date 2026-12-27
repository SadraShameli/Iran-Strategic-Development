import { useMemo, useState } from 'react';

import type { NavNode } from '~/lib/book/outlineTree';

import {
    type BrowseState,
    browseStep,
    pickerEntries,
    pickerGroups,
    type PickerMove,
    PickerPane,
    placeOf,
    searchOutline,
    searchStep,
    sectionRows,
    visibleRows,
    withRow,
} from '~/lib/book/outlinePicker';

interface Choice extends BrowseState {
    readonly hitId: null | string;
}

const START: Choice = {
    entryId: null,
    hitId: null,
    open: new Set(),
    pane: PickerPane.Chapters,
    rowId: null,
};

export function useOutlinePicker(
    tree: readonly NavNode[],
    activePage: null | number,
) {
    const [query, setQuery] = useState('');
    const [choice, setChoice] = useState(START);
    const { open, pane } = choice;
    const groups = useMemo(() => pickerGroups(tree), [tree]);
    const entries = useMemo(() => pickerEntries(tree), [tree]);
    const place = useMemo(() => placeOf(tree, activePage), [tree, activePage]);
    const hits = useMemo(() => searchOutline(tree, query), [tree, query]);
    const entry =
        entries.find(({ id }) => id === choice.entryId) ??
        place.entry ??
        entries[0] ??
        null;
    const rows = useMemo(
        () => visibleRows(sectionRows(entry), open),
        [entry, open],
    );
    const row = rows.find(({ node }) => node.id === choice.rowId)?.node ?? null;
    const hit =
        hits.find(({ node }) => node.id === choice.hitId)?.node ??
        hits[0]?.node ??
        null;
    const placed = sectionRows(place.entry).find(
        ({ node }) => node.id === place.section?.id,
    );
    const isSearching = query.trim() !== '';
    const chosen = pane === PickerPane.Sections ? row : entry;

    const change = (patch: Partial<Choice>) => {
        setChoice((current) => ({ ...current, ...patch }));
    };

    return {
        activeId: (isSearching ? hit : chosen)?.id ?? null,
        chooseEntry: (node: NavNode, next: PickerPane) => {
            change({ entryId: node.id, pane: next, rowId: null });
        },
        chooseHit: (node: NavNode) => {
            change({ hitId: node.id });
        },
        chooseSection: (node: NavNode) => {
            change({ pane: PickerPane.Sections, rowId: node.id });
        },
        entry,
        groups,
        hereEntryId: place.entry?.id ?? null,
        hereSectionId:
            placed?.parent && !open.has(placed.parent.id)
                ? placed.parent.id
                : (placed?.node.id ?? null),
        hits,
        isSearching,
        move: (move: PickerMove): boolean => {
            const patch = isSearching
                ? searchStep(hits, hit, move)
                : browseStep({ entry, open, pane, row, rows }, entries, move);
            if (patch !== null) change(patch);
            return patch !== null;
        },
        open,
        pane,
        query,
        reset: () => {
            setQuery('');
            setChoice({
                ...START,
                entryId: place.entry?.id ?? null,
                rowId: placed?.parent?.id ?? placed?.node.id ?? null,
            });
        },
        rows,
        search: (text: string) => {
            setQuery(text);
            change({ hitId: null });
        },
        showChapters: () => {
            change({ pane: PickerPane.Chapters });
        },
        target: isSearching ? hit : (chosen ?? entry),
        toggle: (node: NavNode, isOpening: boolean) => {
            setChoice((current) => ({
                ...current,
                open: withRow(current.open, node.id, isOpening),
            }));
        },
    };
}
