import type {
    BookSnapshot,
    SnapshotChapter,
    SnapshotPart,
} from '~/lib/book/snapshot';

export interface PartProgress {
    readonly key: string;
    readonly part: null | SnapshotPart;
    readonly planned: number;
    readonly total: number;
    readonly written: number;
}

export function partProgress({
    chapters,
    parts,
}: Pick<BookSnapshot, 'chapters' | 'parts'>): PartProgress[] {
    if (parts.length === 0) return [];
    const known = new Set(parts.map(({ number }) => number));
    return [
        ...parts.map((part) =>
            progressOf(
                part,
                chapters.filter((chapter) => chapter.part === part.number),
            ),
        ),
        progressOf(
            null,
            chapters.filter(({ part }) => part === null || !known.has(part)),
        ),
    ].filter(({ total }) => total > 0);
}

function progressOf(
    part: null | SnapshotPart,
    chapters: readonly SnapshotChapter[],
): PartProgress {
    const planned = chapters.filter((chapter) => chapter.planned).length;
    return {
        key: part ? `part-${String(part.number)}` : 'outside',
        part,
        planned,
        total: chapters.length,
        written: chapters.length - planned,
    };
}
