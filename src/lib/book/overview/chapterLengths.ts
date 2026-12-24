import {
    bookLeaves,
    type BookScope,
    bookStructure,
    leafKey,
    leafScope,
} from '~/lib/book/editing/bookStructure';
import {
    type BookSnapshot,
    EntryKind,
    type PageSpan,
} from '~/lib/book/snapshot';

export interface ChapterLength {
    readonly key: string;
    readonly label: string;
    readonly pages: PageSpan;
    readonly scope: BookScope;
    readonly title: string;
    readonly words: number;
}

export function chapterLengths(
    snapshot: Pick<BookSnapshot, 'chapters' | 'entries' | 'notes' | 'parts'>,
): ChapterLength[] {
    return bookLeaves(bookStructure(snapshot)).flatMap((leaf) => {
        if (leaf.kind !== EntryKind.Chapter || leaf.chapter.planned) return [];
        const { label, pages, title, words } = leaf.chapter;
        return {
            key: leafKey(leaf),
            label,
            pages,
            scope: leafScope(leaf),
            title: title || label,
            words,
        };
    });
}
