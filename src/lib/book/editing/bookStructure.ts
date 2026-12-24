import {
    type BookSnapshot,
    EntryKind,
    type SnapshotChapter,
    type SnapshotEntry,
    type SnapshotNote,
    type SnapshotPart,
} from '~/lib/book/snapshot';

export interface BookGroup {
    readonly key: string;
    readonly leaves: readonly BookLeaf[];
    readonly part: null | SnapshotPart;
}

export type BookLeaf =
    | { readonly chapter: SnapshotChapter; readonly kind: EntryKind.Chapter }
    | { readonly kind: EntryKind.Note; readonly note: SnapshotNote };

export type BookNode = BookLeaf | BookPartNode;

export interface BookPartNode {
    readonly children: readonly BookLeaf[];
    readonly kind: EntryKind.Part;
    readonly part: SnapshotPart;
}

export interface BookScope {
    readonly kind: EntryKind.Chapter | EntryKind.Note;
    readonly number: number;
}

interface StructureIndex {
    readonly chapters: ReadonlyMap<number, SnapshotChapter>;
    readonly notes: ReadonlyMap<number, SnapshotNote>;
    readonly parts: ReadonlyMap<number, SnapshotPart>;
}

type StructureSource = Pick<
    BookSnapshot,
    'chapters' | 'entries' | 'notes' | 'parts'
>;

export function bookGroups(nodes: readonly BookNode[]): BookGroup[] {
    const groups: {
        key: string;
        leaves: BookLeaf[];
        part: null | SnapshotPart;
    }[] = [];
    for (const node of nodes) {
        const last = groups.at(-1);
        if (node.kind === EntryKind.Part) {
            groups.push({
                key: `part-${String(node.part.number)}`,
                leaves: [...node.children],
                part: node.part,
            });
        } else if (last?.part === null) {
            last.leaves.push(node);
        } else {
            groups.push({
                key: `loose-${leafKey(node)}`,
                leaves: [node],
                part: null,
            });
        }
    }
    return groups;
}

export function bookLeaves(nodes: readonly BookNode[]): BookLeaf[] {
    return nodes.flatMap((node) =>
        node.kind === EntryKind.Part ? node.children : [node],
    );
}

export function bookStructure(source: StructureSource): BookNode[] {
    const index: StructureIndex = {
        chapters: byNumber(source.chapters),
        notes: byNumber(source.notes),
        parts: byNumber(source.parts),
    };
    const nodes: BookNode[] = [];
    const placed = new Set<string>();
    for (const entry of source.entries) {
        const node = nodeFor(entry, index);
        const isTaken =
            node !== undefined &&
            node.kind !== EntryKind.Part &&
            placed.has(leafKey(node));
        if (node === undefined || isTaken) continue;
        for (const leaf of bookLeaves([node])) placed.add(leafKey(leaf));
        nodes.push(node);
    }
    const unplaced = [
        ...source.chapters.map(chapterLeaf),
        ...source.notes.map(noteLeaf),
    ].filter((leaf) => !placed.has(leafKey(leaf)));
    return [...nodes, ...unplaced];
}

export function findLeaf(
    leaves: readonly BookLeaf[],
    scope: BookScope,
): BookLeaf | undefined {
    return leaves.find(
        (leaf) =>
            leaf.kind === scope.kind && leafEntry(leaf).number === scope.number,
    );
}

export function leafEntry(leaf: BookLeaf): SnapshotChapter | SnapshotNote {
    return leaf.kind === EntryKind.Chapter ? leaf.chapter : leaf.note;
}

export function leafKey(leaf: BookLeaf): string {
    return scopeKey(leafScope(leaf));
}

export function leafScope(leaf: BookLeaf): BookScope {
    return { kind: leaf.kind, number: leafEntry(leaf).number };
}

export function scopeKey(scope: BookScope): string {
    return `${scope.kind}-${String(scope.number)}`;
}

function byNumber<T extends { readonly number: number }>(
    items: readonly T[],
): Map<number, T> {
    return new Map(items.map((item) => [item.number, item]));
}

function chapterLeaf(chapter: SnapshotChapter): BookLeaf {
    return { chapter, kind: EntryKind.Chapter };
}

function nodeFor(
    entry: SnapshotEntry,
    index: StructureIndex,
): BookNode | undefined {
    switch (entry.kind) {
        case EntryKind.Chapter: {
            const chapter = index.chapters.get(entry.number);
            return chapter && chapterLeaf(chapter);
        }
        case EntryKind.Note: {
            const note = index.notes.get(entry.number);
            return note && noteLeaf(note);
        }
        case EntryKind.Part: {
            const part = index.parts.get(entry.number);
            if (!part) return undefined;
            const children = [...index.chapters.values()]
                .filter((chapter) => chapter.part === part.number)
                .map((chapter) => chapterLeaf(chapter));
            return { children, kind: EntryKind.Part, part };
        }
    }
}

function noteLeaf(note: SnapshotNote): BookLeaf {
    return { kind: EntryKind.Note, note };
}
