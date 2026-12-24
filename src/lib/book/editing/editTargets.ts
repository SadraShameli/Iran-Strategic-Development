import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import {
    type BookSnapshot,
    EntryKind,
    type SnapshotBlock,
    type SnapshotChapter,
    type SnapshotNote,
} from '~/lib/book/snapshot';

export const EDIT_PATH = '/edit';
export const MANIFEST_FILE = 'content/book/book.yml';

enum EditParam {
    File = 'file',
    Line = 'line',
}

export interface EditRequest {
    readonly file: null | string;
    readonly line: null | number;
}

export interface EditTarget {
    readonly file: string;
    readonly line: number;
}

export type FileEntry =
    | {
          readonly entry: SnapshotChapter;
          readonly kind: EntryKind.Chapter;
          readonly number: number;
      }
    | {
          readonly entry: SnapshotNote;
          readonly kind: EntryKind.Note;
          readonly number: number;
      };

type EditSource = Pick<BookSnapshot, 'blocks' | 'chapters' | 'notes'>;

interface ParamReader {
    get(name: string): null | string;
}

export function editHref(file: string, line?: null | number): string {
    const params = new URLSearchParams({ [EditParam.File]: file });
    if (line !== undefined && line !== null) {
        params.set(EditParam.Line, String(line));
    }
    return `${EDIT_PATH}?${params.toString()}`;
}

export function entryOfFile(
    source: EditSource,
    file: string,
): FileEntry | null {
    const chapter = source.chapters.find((entry) => entry.file === file);
    if (chapter) {
        return {
            entry: chapter,
            kind: EntryKind.Chapter,
            number: chapter.number,
        };
    }
    const note = source.notes.find((entry) => entry.file === file);
    return note
        ? { entry: note, kind: EntryKind.Note, number: note.number }
        : null;
}

export function pageEditTarget(
    source: EditSource,
    page: number,
): EditTarget | null {
    const block = source.blocks.find(
        (candidate) =>
            candidate.pages.start <= page && page <= candidate.pages.end,
    );
    const owner = block ? ownerOf(source, block) : entryOnPage(source, page);
    return owner?.file ? { file: owner.file, line: block?.line ?? 1 } : null;
}

export function pageOfLine(
    source: EditSource,
    file: string,
    line: number,
): null | number {
    const found = entryOfFile(source, file);
    if (!found) return null;
    const block = source.blocks.findLast(
        (candidate) =>
            isOwnedBy(candidate, found.kind, found.number) &&
            candidate.line <= line,
    );
    return block?.pages.start ?? found.entry.pages.start;
}

export function parseEditRequest(params: ParamReader): EditRequest {
    const file = params.get(EditParam.File)?.trim() ?? '';
    const line = parseWholeNumber(params.get(EditParam.Line));
    return {
        file: file === '' ? null : file,
        line: line !== null && line > 0 ? line : null,
    };
}

function entryOnPage(
    source: EditSource,
    page: number,
): SnapshotChapter | SnapshotNote | undefined {
    const isOnPage = (entry: SnapshotChapter | SnapshotNote) =>
        entry.pages.start <= page && page <= entry.pages.end;
    return source.chapters.find(isOnPage) ?? source.notes.find(isOnPage);
}

function isOwnedBy(
    block: SnapshotBlock,
    kind: EntryKind,
    number: number,
): boolean {
    return (kind === EntryKind.Chapter ? block.chapter : block.note) === number;
}

function ownerOf(
    source: EditSource,
    block: SnapshotBlock,
): SnapshotChapter | SnapshotNote | undefined {
    return block.chapter === null
        ? source.notes.find((note) => note.number === block.note)
        : source.chapters.find((chapter) => chapter.number === block.chapter);
}
