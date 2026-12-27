import { BOOK_CHECKS, type BookUnderCheck } from '~/lib/book/checks/bookChecks';
import { Severity } from '~/lib/book/checks/Check';
import { type BookManifest, writtenEntries } from '~/lib/book/manifest';
import {
    type ContentBlock,
    countWords,
    isContentBlock,
    parseMarkdownBlocks,
} from '~/lib/book/markdown';
import {
    type Bookmark,
    Outline,
    type OutlineChapter,
    type OutlineNote,
} from '~/lib/book/outline';
import {
    BlockKind,
    type BookInfo,
    type BookSnapshot,
    type BuildInfo,
    type Diagnostic,
    SNAPSHOT_SCHEMA_VERSION,
    type SnapshotBlock,
    type SnapshotCheck,
    type SnapshotSection,
} from '~/lib/book/snapshot';

export interface SnapshotInput {
    readonly build: BuildInfo;
    readonly builtAt: string;
    readonly chapterSources: ReadonlyMap<string, string>;
    readonly contentDirectory: string;
    readonly contentFiles: readonly string[];
    readonly manifest: BookManifest;
    readonly manifestSha: string;
    readonly modifiedAt: ReadonlyMap<string, string>;
    readonly pdf: PdfLayout;
    readonly version: string;
}

export interface SnapshotResult {
    readonly snapshot: BookSnapshot;
    readonly warnings: readonly Diagnostic[];
}

interface Content<T> {
    readonly blocks: SnapshotBlock[];
    readonly entry: T & {
        readonly file?: string | undefined;
        readonly words: number;
    };
    readonly warnings: Diagnostic[];
}

interface Owner {
    readonly chapter: null | number;
    readonly note: null | number;
    readonly prefix: string;
}

interface PdfLayout {
    readonly bookmarks: readonly Bookmark[];
    readonly pageCount: number;
    readonly pageLabels: readonly string[];
}

type Placed = Pick<OutlineChapter, 'pages' | 'sections'>;

const TITLE_HEADING_LEVEL = 1;
const MANIFEST_NAME = 'book.yml';

export function bookInfoOf({
    subtitle,
    subtitles,
    title,
    titles,
    volume,
    volumes,
}: BookManifest): Omit<BookInfo, 'pageCount' | 'pageLabels'> {
    return {
        ...(subtitle !== null && { subtitle, subtitles }),
        title,
        titles,
        ...(volume !== null && { volume, volumes }),
    };
}

export function buildSnapshot(input: SnapshotInput): SnapshotResult {
    const { outline, warnings } = Outline.fromBookmarks(
        input.pdf.bookmarks,
        input.manifest,
        input.pdf.pageCount,
    );
    const chapterContents = outline.chapters.map((chapter) =>
        contentOf(
            chapter,
            {
                chapter: chapter.number,
                note: null,
                prefix: `c${chapter.number}`,
            },
            input,
        ),
    );
    const noteContents = outline.notes.map((note) =>
        contentOf(
            note,
            { chapter: null, note: note.number, prefix: `n${note.number}` },
            input,
        ),
    );
    const chapters = chapterContents.map((content) => content.entry);
    const notes = noteContents.map((content) => content.entry);
    const blocks = [...chapterContents, ...noteContents]
        .toSorted(
            (first, second) =>
                first.entry.pages.start - second.entry.pages.start,
        )
        .flatMap((content) => content.blocks);
    const written = [...chapters, ...notes];
    return {
        snapshot: {
            blocks,
            book: {
                ...bookInfoOf(input.manifest),
                pageCount: input.pdf.pageCount,
                pageLabels: [...input.pdf.pageLabels],
            },
            build: input.build,
            builtAt: input.builtAt,
            chapters,
            checks: checksOf(input),
            entries: [...outline.entries],
            manifestSha: input.manifestSha,
            notes,
            parts: [...outline.parts],
            schemaVersion: SNAPSHOT_SCHEMA_VERSION,
            stats: {
                chapters: chapters.length,
                characters: blocks.reduce(
                    (sum, block) => sum + block.text.length,
                    0,
                ),
                notes: notes.length,
                plannedChapters: chapters.filter((chapter) => chapter.planned)
                    .length,
                sections: written.reduce(
                    (sum, entry) => sum + entry.sections.length,
                    0,
                ),
                words: written.reduce((sum, entry) => sum + entry.words, 0),
            },
            version: input.version,
        },
        warnings: [
            ...warnings,
            ...[...chapterContents, ...noteContents].flatMap(
                (content) => content.warnings,
            ),
        ],
    };
}

export function checksFor(book: BookUnderCheck): SnapshotCheck[] {
    return BOOK_CHECKS.run(book).map(
        ({ code, detail, file, line, message, severity }) => ({
            code,
            ...(detail && { detail }),
            file: file ?? book.manifestFile,
            ...(line !== undefined && { line }),
            message,
            severity,
        }),
    );
}

function checksOf(input: SnapshotInput): SnapshotCheck[] {
    return checksFor({
        chapters: writtenEntries(input.manifest).map((entry) => ({
            file: `${input.contentDirectory}/${entry.file}`,
            text: input.chapterSources.get(entry.file) ?? null,
        })),
        contentFiles: input.contentFiles,
        manifest: input.manifest,
        manifestFile: `${input.contentDirectory}/${MANIFEST_NAME}`,
    });
}

function contentOf<T extends OutlineChapter | OutlineNote>(
    entry: T,
    owner: Owner,
    input: SnapshotInput,
): Content<T> {
    if (entry.file === undefined) {
        return { blocks: [], entry: { ...entry, words: 0 }, warnings: [] };
    }
    const file = `${input.contentDirectory}/${entry.file}`;
    const source = input.chapterSources.get(entry.file);
    const modifiedAt = input.modifiedAt.get(entry.file);
    const dated = modifiedAt === undefined ? {} : { modifiedAt };
    if (source === undefined) {
        return {
            blocks: [],
            entry: { ...entry, file, ...dated, words: 0 },
            warnings: [
                {
                    file,
                    message:
                        'The text of this chapter was not available for the snapshot.',
                    severity: Severity.Warning,
                },
            ],
        };
    }
    const markdown = parseMarkdownBlocks(source).filter(isContentBlock);
    const headings = sectionHeadings(markdown).length;
    return {
        blocks: placeBlocks(markdown, entry, owner),
        entry: {
            ...entry,
            file,
            ...dated,
            words: markdown.reduce(
                (sum, block) => sum + countWords(block.text),
                0,
            ),
        },
        warnings:
            headings === entry.sections.length
                ? []
                : [
                      {
                          file,
                          message: `This chapter has ${headings} headings but the PDF shows ${entry.sections.length}; the pages of its blocks are approximate.`,
                          severity: Severity.Warning,
                      },
                  ],
    };
}

function isTitleHeading(block: ContentBlock, index: number): boolean {
    return (
        index === 0 &&
        block.kind === BlockKind.Heading &&
        block.level === TITLE_HEADING_LEVEL
    );
}

function placeBlocks(
    markdown: readonly ContentBlock[],
    entry: Placed,
    owner: Owner,
): SnapshotBlock[] {
    const { sections } = entry;
    let sectionIndex = -1;
    let headingsSeen = 0;
    return markdown.map((block, index) => {
        if (block.kind === BlockKind.Heading && !isTitleHeading(block, index)) {
            headingsSeen += 1;
            sectionIndex = Math.min(headingsSeen, sections.length) - 1;
        }
        const section: SnapshotSection | undefined = sections[sectionIndex];
        const next = sections[sectionIndex + 1];
        const start = section?.page ?? entry.pages.start;
        const isOwnHeading =
            block.kind === BlockKind.Heading &&
            section !== undefined &&
            headingsSeen <= sections.length;
        const end = isOwnHeading
            ? start
            : Math.max(start, next?.page ?? entry.pages.end);
        return {
            chapter: owner.chapter,
            id: `${owner.prefix}-b${index + 1}`,
            kind: block.kind,
            line: block.line,
            note: owner.note,
            pages: { end: isTitleHeading(block, index) ? start : end, start },
            sectionId: section?.id ?? null,
            text: block.text,
        };
    });
}

function sectionHeadings(markdown: readonly ContentBlock[]): ContentBlock[] {
    return markdown.filter(
        (block, index) =>
            block.kind === BlockKind.Heading && !isTitleHeading(block, index),
    );
}
