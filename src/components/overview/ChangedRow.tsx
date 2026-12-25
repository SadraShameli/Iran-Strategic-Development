'use client';

import { useEffect, useMemo, useRef } from 'react';

import { useEditing } from '~/components/editor/EditingProvider';
import {
    CHAPTERS_SCOPE,
    CHAPTERS_SIZE,
} from '~/components/overview/chapterFilter';
import { useBookEdits } from '~/hooks/useBookEdits';
import { useTableView } from '~/hooks/useTableView';
import { bookLeaves, type BookNode } from '~/lib/book/editing/bookStructure';
import { BookPlaces } from '~/lib/book/editing/structurePlaces';
import { EntryKind } from '~/lib/book/snapshot';

export interface ChangedRowProps {
    readonly identity: string;
    readonly structure: readonly BookNode[];
}

const MARKED_MS = 15_000;
const MARKED_ROW = '[data-slot="data-table"] [data-marked="true"]';

export function ChangedRow({ identity, structure }: ChangedRowProps) {
    const { manifestSha } = useBookEdits();
    const { change, view } = useTableView(CHAPTERS_SCOPE, CHAPTERS_SIZE);
    const { setChangedEntry } = useEditing();
    const found = useRef(false);
    const order = useMemo(
        () => orderOf(identity, structure),
        [identity, structure],
    );
    const isReady = manifestSha !== null && order !== null;

    useEffect(() => {
        if (!isReady || found.current) return;
        const row = document.querySelector(MARKED_ROW);
        if (row === null) {
            change({
                filters: {},
                page: Math.floor(order / view.size) + 1,
                query: '',
                sort: null,
            });
            return;
        }
        found.current = true;
        row.scrollIntoView({ behavior: 'instant', block: 'center' });
        if (document.activeElement === document.body) {
            row.querySelector<HTMLElement>('a, button')?.focus({
                preventScroll: true,
            });
        }
    }, [change, isReady, order, view]);

    useEffect(() => {
        if (!isReady) return;
        const timer = setTimeout(() => {
            setChangedEntry(null);
        }, MARKED_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [isReady, setChangedEntry]);

    return null;
}

function orderOf(
    identity: string,
    structure: readonly BookNode[],
): null | number {
    const node = new BookPlaces(structure).find(identity);
    if (node === null) return null;
    const leaves = bookLeaves(structure);
    if (node.kind !== EntryKind.Part) return leaves.indexOf(node);
    const before = bookLeaves(structure.slice(0, structure.indexOf(node)));
    return node.children.length > 0
        ? before.length
        : Math.max(0, before.length - 1);
}
