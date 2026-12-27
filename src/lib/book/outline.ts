import { Severity } from '~/lib/book/checks/Check';
import { chapterLabel, partLabel } from '~/lib/book/labels';
import type {
    BookManifest,
    ManifestChapter,
    ManifestNote,
    ManifestPart,
} from '~/lib/book/manifest';
import { type PageMap, PageRange } from '~/lib/book/selector';
import type {
    Diagnostic,
    PageSpan,
    SnapshotChapter,
    SnapshotEntry,
    SnapshotNote,
    SnapshotPart,
    SnapshotSection,
} from '~/lib/book/snapshot';
import { EntryKind } from '~/lib/book/snapshot';

export interface Bookmark {
    readonly level: number;
    readonly page: number;
    readonly title: string;
    readonly top: number;
}

export type OutlineChapter = Omit<SnapshotChapter, 'words'>;

export interface OutlineLocation {
    readonly chapter: null | OutlineChapter;
    readonly note: null | OutlineNote;
    readonly part: null | SnapshotPart;
    readonly section: null | SnapshotSection;
}

export type OutlineNote = Omit<SnapshotNote, 'words'>;

export interface OutlineSource {
    readonly book: { readonly pageCount: number };
    readonly chapters: readonly OutlineChapter[];
    readonly entries: readonly SnapshotEntry[];
    readonly notes: readonly OutlineNote[];
    readonly parts: readonly SnapshotPart[];
}

interface Opened {
    readonly entry: ManifestChapter | ManifestNote;
    readonly page: number;
    readonly sections: SnapshotSection[];
    readonly title: string;
}

interface Slot {
    readonly entry: ManifestChapter | ManifestNote | ManifestPart;
    readonly level: number;
}

const TOP_LEVEL = 1;
const PART_CHAPTER_LEVEL = 2;
const DEEPEST_SECTION_LEVEL = 6;
const HEADING_ADVICE =
    'check that every chapter and note file has exactly one # heading.';

export class Outline implements PageMap {
    static fromBookmarks(
        bookmarks: readonly Bookmark[],
        manifest: BookManifest,
        pageCount: number,
    ): { outline: Outline; warnings: Diagnostic[] } {
        const slots = slotsOf(manifest);
        const parts: SnapshotPart[] = [];
        const opened: Opened[] = [];
        const starts: number[] = [];
        let matched = 0;
        let current: Opened | undefined;
        let isInPart = false;
        for (const bookmark of bookmarks) {
            const isSlot =
                bookmark.level === TOP_LEVEL ||
                (isInPart && bookmark.level === PART_CHAPTER_LEVEL);
            if (!isSlot) {
                current?.sections.push(
                    sectionOf(bookmark, current, isInPart ? 1 : 0),
                );
                continue;
            }
            starts.push(bookmark.page);
            const slot = slots[matched];
            matched += 1;
            current = undefined;
            if (bookmark.level === TOP_LEVEL) {
                isInPart = slot?.entry.kind === EntryKind.Part;
            }
            if (slot === undefined) continue;
            if (slot.entry.kind === EntryKind.Part) {
                parts.push({
                    label: partLabel(slot.entry.number),
                    number: slot.entry.number,
                    page: bookmark.page,
                    title: slot.entry.title,
                    titles: slot.entry.titles,
                });
                continue;
            }
            current = {
                entry: slot.entry,
                page: bookmark.page,
                sections: [],
                title: titleAfter(bookmark.title, labelOf(slot.entry)),
            };
            opened.push(current);
        }
        const ended = opened.map((entry) => ({
            ...entry,
            end: endOf(entry.page, starts, pageCount),
        }));
        const chapters = ended.flatMap((entry) =>
            entry.entry.kind === EntryKind.Chapter
                ? [outlineChapter(entry.entry, entry)]
                : [],
        );
        const notes = ended.flatMap((entry) =>
            entry.entry.kind === EntryKind.Note
                ? [outlineNote(entry.entry, entry)]
                : [],
        );
        return {
            outline: new Outline({
                book: { pageCount },
                chapters,
                entries: entriesOf(manifest, chapters, notes, parts),
                notes,
                parts,
            }),
            warnings: mismatch(slots.length, matched),
        };
    }

    static fromSnapshot(source: OutlineSource): Outline {
        return new Outline(source);
    }

    readonly chapters: readonly OutlineChapter[];
    readonly entries: readonly SnapshotEntry[];
    readonly notes: readonly OutlineNote[];
    readonly pageCount: number;
    readonly parts: readonly SnapshotPart[];

    constructor(source: OutlineSource) {
        this.chapters = source.chapters;
        this.entries = source.entries;
        this.notes = source.notes;
        this.pageCount = source.book.pageCount;
        this.parts = source.parts;
    }

    private partOn(
        page: number,
        chapter: OutlineChapter | undefined,
        note: OutlineNote | undefined,
    ): null | SnapshotPart {
        if (note !== undefined) return null;
        return chapter === undefined
            ? (this.parts.find((part) => part.page === page) ?? null)
            : (this.parts.find((part) => part.number === chapter.part) ?? null);
    }

    chapterNumbers(): number[] {
        return this.chapters.map((chapter) => chapter.number);
    }

    chapterPages(chapter: number): null | PageRange {
        return pagesOf(this.chapters, chapter);
    }

    noteNumbers(): number[] {
        return this.notes.map((note) => note.number);
    }

    notePages(note: number): null | PageRange {
        return pagesOf(this.notes, note);
    }

    locate(page: number): OutlineLocation {
        const chapter = this.chapters.find((entry) => isOnPage(entry, page));
        const note = this.notes.find((entry) => isOnPage(entry, page));
        const shown = chapter ?? note;
        return {
            chapter: chapter ?? null,
            note: note ?? null,
            part: this.partOn(page, chapter, note),
            section:
                shown?.sections.findLast((section) => section.page <= page) ??
                null,
        };
    }
}

function endOf(
    start: number,
    starts: readonly number[],
    pageCount: number,
): number {
    const next = starts
        .filter((page) => page > start)
        .reduce((first, page) => Math.min(first, page), pageCount + 1);
    return Math.max(start, next - 1);
}

function entriesOf(
    manifest: BookManifest,
    chapters: readonly OutlineChapter[],
    notes: readonly OutlineNote[],
    parts: readonly SnapshotPart[],
): SnapshotEntry[] {
    const found = new Set([
        ...chapters.map((chapter) => `${EntryKind.Chapter}:${chapter.number}`),
        ...notes.map((note) => `${EntryKind.Note}:${note.number}`),
        ...parts.map((part) => `${EntryKind.Part}:${part.number}`),
    ]);
    return manifest.entries
        .map((entry) => ({ kind: entry.kind, number: entry.number }))
        .filter((entry) => found.has(`${entry.kind}:${entry.number}`));
}

function isOnPage(entry: { readonly pages: PageSpan }, page: number): boolean {
    return entry.pages.start <= page && page <= entry.pages.end;
}

function labelOf(entry: ManifestChapter | ManifestNote): string {
    return entry.kind === EntryKind.Chapter
        ? chapterLabel(entry.number)
        : entry.label;
}

function mismatch(listed: number, found: number): Diagnostic[] {
    if (listed === found) return [];
    const message =
        listed > found
            ? `The manifest lists ${listed} parts, chapters and notes but the PDF has ${found}; ${HEADING_ADVICE}`
            : `The PDF has ${found} part, chapter and note headings but the manifest lists ${listed}; ${HEADING_ADVICE}`;
    return [{ message, severity: Severity.Warning }];
}

function outlineChapter(
    chapter: ManifestChapter,
    { end, page, sections, title }: Opened & { readonly end: number },
): OutlineChapter {
    return {
        ...(!chapter.planned && { file: chapter.file }),
        label: chapterLabel(chapter.number),
        number: chapter.number,
        pages: { end, start: page },
        part: chapter.part,
        planned: chapter.planned,
        sections,
        title,
        titles: chapter.titles,
    };
}

function outlineNote(
    note: ManifestNote,
    { end, page, sections, title }: Opened & { readonly end: number },
): OutlineNote {
    return {
        ...(!note.planned && { file: note.file }),
        label: note.label,
        labels: note.labels,
        number: note.number,
        pages: { end, start: page },
        planned: note.planned,
        sections,
        title,
        titles: note.titles,
    };
}

function pagesOf(
    entries: readonly { readonly number: number; readonly pages: PageSpan }[],
    number: number,
): null | PageRange {
    const found = entries.find((entry) => entry.number === number);
    return found === undefined
        ? null
        : new PageRange(found.pages.start, found.pages.end);
}

function sectionOf(
    bookmark: Bookmark,
    opened: Opened,
    depthBelowLevel: number,
): SnapshotSection {
    const prefix =
        opened.entry.kind === EntryKind.Chapter
            ? `c${opened.entry.number}`
            : `n${opened.entry.number}`;
    return {
        id: `${prefix}-s${opened.sections.length + 1}`,
        level: Math.min(
            bookmark.level - depthBelowLevel,
            DEEPEST_SECTION_LEVEL,
        ),
        page: bookmark.page,
        title: bookmark.title.trim(),
        top: bookmark.top,
    };
}

function slotsOf(manifest: BookManifest): Slot[] {
    return manifest.entries.flatMap((entry): Slot[] =>
        entry.kind === EntryKind.Part
            ? [
                  { entry, level: TOP_LEVEL },
                  ...entry.chapters.map((chapter) => ({
                      entry: chapter,
                      level: PART_CHAPTER_LEVEL,
                  })),
              ]
            : [{ entry, level: TOP_LEVEL }],
    );
}

function titleAfter(bookmarkTitle: string, label: string): string {
    const title = bookmarkTitle.trim();
    if (title === label) return '';
    return title.startsWith(`${label}:`)
        ? title.slice(label.length + 1).trim()
        : title;
}
