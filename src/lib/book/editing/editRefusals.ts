import type { FindingDetail } from '~/lib/book/checks/Check';
import type { EntryRef } from '~/lib/book/editing/structureEdits';
import type { Diagnostic, EntryKind } from '~/lib/book/snapshot';

export enum EditRefusalCode {
    AlreadyListed = 'already-listed',
    AlreadyWritten = 'already-written',
    CannotRename = 'cannot-rename',
    EntryGone = 'entry-gone',
    FileAppeared = 'file-appeared',
    FileChanged = 'file-changed',
    FileMissing = 'file-missing',
    ManifestChanged = 'manifest-changed',
    ManifestInvalid = 'manifest-invalid',
    ManifestMissing = 'manifest-missing',
    ManifestWouldBreak = 'manifest-would-break',
    NextToItself = 'next-to-itself',
    NoChapterList = 'no-chapter-list',
    NoContents = 'no-contents',
    NotWritten = 'not-written',
    TitleNeeded = 'title-needed',
    TopLevelOnly = 'top-level-only',
    UndoTooLate = 'undo-too-late',
    WrittenInFile = 'written-in-file',
}

export interface EditRefusal {
    readonly detail: FindingDetail;
    readonly error: string;
}

const NOT_VALID = 'it is not valid';

export function alreadyListed(file: string): EditRefusal {
    return refusal(
        EditRefusalCode.AlreadyListed,
        `${file} is already in the book.`,
        { file },
    );
}

export function alreadyWritten(ref: EntryRef, file: string): EditRefusal {
    return refusal(
        EditRefusalCode.AlreadyWritten,
        `${describe(ref)} is already written in ${file}.`,
        { ...ref, file },
    );
}

export function cannotRename(ref: EntryRef): EditRefusal {
    return refusal(
        EditRefusalCode.CannotRename,
        `${describe(ref)} cannot be renamed here.`,
        { ...ref },
    );
}

export function entryGone(ref: EntryRef): EditRefusal {
    return refusal(
        EditRefusalCode.EntryGone,
        `There is no ${ref.kind} ${ref.number}.`,
        { ...ref },
    );
}

export function fileAppeared(file: string): EditRefusal {
    return refusal(
        EditRefusalCode.FileAppeared,
        `${file} appeared meanwhile; reload and try again.`,
        { file },
    );
}

export function fileChanged(file: string): EditRefusal {
    return refusal(
        EditRefusalCode.FileChanged,
        `${file} changed meanwhile; reload and try again.`,
        { file },
    );
}

export function fileMissing(file: string): EditRefusal {
    return refusal(EditRefusalCode.FileMissing, `${file} is missing.`, {
        file,
    });
}

export function manifestChanged(): EditRefusal {
    return refusal(
        EditRefusalCode.ManifestChanged,
        'book.yml changed since this page was loaded; reload and try again.',
    );
}

export function manifestInvalid(issues: readonly Diagnostic[]): EditRefusal {
    return refusal(
        EditRefusalCode.ManifestInvalid,
        `Fix book.yml first: ${issues[0]?.message ?? NOT_VALID}`,
        { line: issues[0]?.line ?? 0 },
    );
}

export function manifestMissing(): EditRefusal {
    return refusal(EditRefusalCode.ManifestMissing, 'book.yml is missing.');
}

export function manifestWouldBreak(issues: readonly Diagnostic[]): EditRefusal {
    const message = issues[0]?.message ?? NOT_VALID;
    return refusal(
        EditRefusalCode.ManifestWouldBreak,
        `This change would break book.yml: ${message}`,
        { message },
    );
}

export function nextToItself(): EditRefusal {
    return refusal(
        EditRefusalCode.NextToItself,
        'An entry cannot move next to itself.',
    );
}

export function noChapterList(part: number): EditRefusal {
    return refusal(
        EditRefusalCode.NoChapterList,
        `Part ${part} has no chapter list.`,
        { number: part },
    );
}

export function noContents(): EditRefusal {
    return refusal(EditRefusalCode.NoContents, 'book.yml has no contents.');
}

export function notWritten(): EditRefusal {
    return refusal(
        EditRefusalCode.NotWritten,
        'Only chapters and notes are written in files.',
    );
}

export function titleNeeded(ref: EntryRef): EditRefusal {
    return refusal(
        EditRefusalCode.TitleNeeded,
        `${describe(ref)} has no planned title yet; give it one.`,
        { ...ref },
    );
}

export function topLevelOnly(kind: EntryKind): EditRefusal {
    return refusal(
        EditRefusalCode.TopLevelOnly,
        `A ${kind} stands at the top level of the book; place it before or after a part, a standalone chapter or a note.`,
        { kind },
    );
}

export function undoTooLate(): EditRefusal {
    return refusal(
        EditRefusalCode.UndoTooLate,
        'book.yml changed after this edit, so the edit can no longer be undone.',
    );
}

export function writtenInFile(ref: EntryRef, file: string): EditRefusal {
    return refusal(
        EditRefusalCode.WrittenInFile,
        `${describe(ref)} is written in ${file}; change its # heading there.`,
        { ...ref, file },
    );
}

function describe({ kind, number }: EntryRef): string {
    return `${kind.charAt(0).toUpperCase()}${kind.slice(1)} ${number}`;
}

function refusal(
    variant: EditRefusalCode,
    error: string,
    values: FindingDetail['values'] = {},
): EditRefusal {
    return { detail: { values, variant }, error };
}
