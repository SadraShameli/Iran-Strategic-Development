import 'server-only';

import {
    CONTENT_DIRECTORY,
    MANIFEST_FILE,
} from '~/lib/book/editing/contentPath';
import {
    alreadyListed,
    alreadyWritten,
    type EditRefusal,
    entryGone,
    fileAppeared,
    fileChanged,
    fileMissing,
    manifestChanged,
    manifestInvalid,
    manifestMissing,
    notWritten,
    titleNeeded,
    undoTooLate,
} from '~/lib/book/editing/editRefusals';
import { fileForEntry } from '~/lib/book/editing/fileNames';
import {
    attachFile,
    type EditResult,
    insertEntry,
    moveEntry,
    newManifest,
    removeEntry,
    renameEntry,
} from '~/lib/book/editing/manifestEdits';
import { retitled } from '~/lib/book/editing/retitled';
import {
    type EntryRef,
    type Expectation,
    type LooseText,
    type ManifestGuard,
    type NewEntry,
    type Placement,
    PlacementPosition,
    StructureOp,
    type StructureOperation,
    type TextChange,
} from '~/lib/book/editing/structureEdits';
import {
    type BookManifest,
    manifestChapters,
    manifestNotes,
    manifestParts,
    parseManifest,
    writtenEntries,
} from '~/lib/book/manifest';
import { headingTitle } from '~/lib/book/markdown';
import type { NewBook } from '~/lib/book/newBook';
import { RevisionKind } from '~/lib/book/revisionKind';
import { EntryKind } from '~/lib/book/snapshot';
import { BookHistory } from '~/server/book/BookHistory';
import {
    type ContentFile,
    ContentStore,
    SaveStatus,
} from '~/server/book/ContentStore';
import { db, type Queries } from '~/server/db';

export enum EditStatus {
    Conflict = 'conflict',
    Invalid = 'invalid',
    Saved = 'saved',
}

export type EditOutcome =
    | (EditRefusal & {
          readonly manifestSha: string;
          readonly status: EditStatus.Conflict;
      })
    | (EditRefusal & { readonly status: EditStatus.Invalid })
    | {
          readonly file?: string;
          readonly manifestSha: string;
          readonly status: EditStatus.Saved;
          readonly text?: TextChange;
      };

interface OpenManifest {
    readonly current: ContentFile;
    readonly manifest: BookManifest;
}

class BookEdit {
    constructor(
        private readonly store: ContentStore,
        private readonly history: BookHistory,
        private readonly author: string,
    ) {}

    async #apply(
        open: OpenManifest,
        operation: StructureOperation,
    ): Promise<EditOutcome> {
        const { current } = open;
        switch (operation.op) {
            case StructureOp.Insert: {
                return this.#insert(open, operation.entry, operation.placement);
            }
            case StructureOp.Move: {
                return this.#save(
                    current,
                    moveEntry(
                        current.text,
                        operation.entry,
                        operation.placement,
                    ),
                );
            }
            case StructureOp.PutBack: {
                return this.#putBack(
                    open,
                    operation.entry,
                    operation.placement,
                );
            }
            case StructureOp.Remove: {
                return this.#save(
                    current,
                    removeEntry(current.text, operation.entry),
                );
            }
            case StructureOp.Rename: {
                return this.#rename(open, operation);
            }
            case StructureOp.Undo: {
                return this.#undo(current, operation);
            }
        }
    }

    async #create(
        open: OpenManifest,
        file: string,
        title: string,
        edit: (text: string) => EditResult,
    ): Promise<EditOutcome> {
        const edited = edit(open.current.text);
        if (!edited.ok) return invalid(edited);
        const repoFile = `${CONTENT_DIRECTORY}/${file}`;
        const created = await this.store.write(repoFile, `# ${title}\n`, null, {
            author: this.author,
            kind: RevisionKind.Created,
        });
        if (created.status === SaveStatus.Conflict) {
            return conflict(fileAppeared(repoFile), open.current.sha256);
        }
        const saved = await this.#save(open.current, edited);
        return saved.status === EditStatus.Saved
            ? { ...saved, file: repoFile }
            : saved;
    }

    async #fileFor(
        open: OpenManifest,
        kind: EntryKind.Chapter | EntryKind.Note,
        part: null | number,
        title: string,
    ): Promise<string> {
        const taken = [
            ...(await this.#storedFiles()),
            ...writtenEntries(open.manifest).map((entry) => entry.file),
        ];
        const partTitle =
            part === null
                ? null
                : (manifestParts(open.manifest).find(
                      (candidate) => candidate.number === part,
                  )?.title ?? null);
        return fileForEntry({ kind, part: partTitle, taken, title });
    }

    async #insert(
        open: OpenManifest,
        entry: NewEntry,
        placement: Placement,
    ): Promise<EditOutcome> {
        if (entry.kind === EntryKind.Part || entry.write !== true) {
            return this.#save(
                open.current,
                insertEntry(open.current.text, entry, placement),
            );
        }
        const file = await this.#fileFor(
            open,
            entry.kind,
            partOf(open.manifest, placement),
            entry.title,
        );
        return this.#create(open, file, entry.title, (text) =>
            insertEntry(text, { ...entry, file }, placement),
        );
    }

    async #open(
        guard: ManifestGuard,
        ref: EntryRef | null,
    ): Promise<EditOutcome | OpenManifest> {
        const current = await this.store.lock(MANIFEST_FILE);
        if (current === null) return invalid(manifestMissing());
        if (guard.manifestSha !== current.sha256) {
            return conflict(manifestChanged(), current.sha256);
        }
        const { issues, manifest } = parseManifest(current.text, MANIFEST_FILE);
        if (manifest === null) return invalid(manifestInvalid(issues));
        return ref === null || isExpected(manifest, ref, guard.expect)
            ? { current, manifest }
            : conflict(manifestChanged(), current.sha256);
    }

    async #putBack(
        open: OpenManifest,
        { file, kind, label }: LooseText,
        placement: Placement,
    ): Promise<EditOutcome> {
        const stored = await this.store.lock(file);
        if (stored === null) return invalid(fileMissing(file));
        const listed = stored.file.slice(`${CONTENT_DIRECTORY}/`.length);
        const isListed = writtenEntries(open.manifest).some(
            (entry) => entry.file === listed,
        );
        if (isListed) return invalid(alreadyListed(stored.file));
        const title = headingTitle(stored.text) ?? listed;
        const earlier = await this.history.lastListing(stored.file);
        const text = { file: listed, title, titles: earlier?.titles };
        const noteLabel = label ?? title;
        const hasSameLabel =
            earlier?.kind === EntryKind.Note && earlier.label === noteLabel;
        return this.#save(
            open.current,
            insertEntry(
                open.current.text,
                kind === EntryKind.Note
                    ? {
                          ...text,
                          kind,
                          label: noteLabel,
                          labels: hasSameLabel ? earlier.labels : undefined,
                      }
                    : { ...text, kind },
                placement,
            ),
        );
    }

    async #rename(
        open: OpenManifest,
        operation: Extract<StructureOperation, { op: StructureOp.Rename }>,
    ): Promise<EditOutcome> {
        const file = writtenFileOf(open.manifest, operation.entry);
        if (file === null || operation.title === undefined) {
            return this.#save(
                open.current,
                renameEntry(open.current.text, operation.entry, operation),
            );
        }
        const { label, labels, titles } = operation;
        const isListedAnew = [label, labels, titles].some(
            (names) => names !== undefined,
        );
        const listed = isListedAnew
            ? renameEntry(open.current.text, operation.entry, {
                  label,
                  labels,
                  titles,
              })
            : null;
        if (listed !== null && !listed.ok) return invalid(listed);
        const repoFile = `${CONTENT_DIRECTORY}/${file}`;
        const chapter = await this.store.read(repoFile);
        if (chapter === null) return invalid(fileMissing(repoFile));
        const saved = await this.store.write(
            repoFile,
            retitled(chapter.text, operation.title),
            chapter.sha256,
            { author: this.author, kind: RevisionKind.Saved },
        );
        if (saved.status === SaveStatus.Conflict) {
            return conflict(fileChanged(repoFile), open.current.sha256);
        }
        const outcome =
            listed === null
                ? {
                      manifestSha: open.current.sha256,
                      status: EditStatus.Saved as const,
                  }
                : await this.#save(open.current, listed);
        return outcome.status === EditStatus.Saved
            ? {
                  ...outcome,
                  ...changedText(repoFile, chapter.sha256, saved.sha256),
              }
            : outcome;
    }

    async #save(
        current: ContentFile,
        edited: EditResult,
        kind: RevisionKind = RevisionKind.Saved,
    ): Promise<EditOutcome> {
        if (!edited.ok) return invalid(edited);
        const saved = await this.store.write(
            MANIFEST_FILE,
            edited.text,
            current.sha256,
            { author: this.author, kind },
        );
        if (saved.status === SaveStatus.Saved) {
            return { manifestSha: saved.sha256, status: EditStatus.Saved };
        }
        return saved.current === null
            ? invalid(manifestMissing())
            : conflict(manifestChanged(), saved.current.sha256);
    }

    async #storedFiles(): Promise<string[]> {
        const files = await this.store.list();
        return files.map((file) => file.slice(CONTENT_DIRECTORY.length + 1));
    }

    async #undo(
        current: ContentFile,
        { text, to }: Extract<StructureOperation, { op: StructureOp.Undo }>,
    ): Promise<EditOutcome> {
        const order = await this.store.earlierText(MANIFEST_FILE, to);
        if (order === null) return invalid(undoTooLate());
        const isTextUndone = await this.#undoText(text);
        if (!isTextUndone) return invalid(undoTooLate());
        const saved = await this.#save(
            current,
            { ok: true, text: order },
            RevisionKind.Restored,
        );
        return text !== undefined && saved.status === EditStatus.Saved
            ? { ...saved, ...changedText(text.file, text.after, text.before) }
            : saved;
    }

    async #undoText(change: TextChange | undefined): Promise<boolean> {
        if (change === undefined) return true;
        const { after, before, file } = change;
        const text = await this.store.earlierText(file, before);
        if (text === null) return false;
        const saved = await this.store.write(file, text, after, {
            author: this.author,
            kind: RevisionKind.Restored,
        });
        return saved.status === SaveStatus.Saved;
    }

    async apply(
        operation: StructureOperation,
        guard: ManifestGuard,
    ): Promise<EditOutcome> {
        const open = await this.#open(guard, referenceOf(operation));
        if (!('status' in open)) return this.#apply(open, operation);
        const isTooLate =
            operation.op === StructureOp.Undo &&
            open.status === EditStatus.Conflict;
        return isTooLate ? invalid(undoTooLate()) : open;
    }

    async startBook({
        chapter,
        chapterTitles,
        title,
        titles,
    }: NewBook): Promise<EditOutcome> {
        const existing = await this.store.lock(MANIFEST_FILE);
        if (existing !== null) {
            return conflict(manifestChanged(), existing.sha256);
        }
        const file = fileForEntry({
            kind: EntryKind.Chapter,
            part: null,
            taken: await this.#storedFiles(),
            title: chapter,
        });
        const repoFile = `${CONTENT_DIRECTORY}/${file}`;
        const change = { author: this.author, kind: RevisionKind.Created };
        const manifest = await this.store.write(
            MANIFEST_FILE,
            newManifest({ title, titles }, file, chapterTitles),
            null,
            change,
        );
        if (manifest.status === SaveStatus.Conflict) {
            return invalid(manifestChanged());
        }
        const created = await this.store.write(
            repoFile,
            `# ${chapter}\n`,
            null,
            change,
        );
        return created.status === SaveStatus.Conflict
            ? invalid(fileAppeared(repoFile))
            : {
                  file: repoFile,
                  manifestSha: manifest.sha256,
                  status: EditStatus.Saved,
              };
    }

    async startWriting(
        ref: EntryRef,
        guard: ManifestGuard,
        title?: string,
    ): Promise<EditOutcome> {
        const open = await this.#open(guard, ref);
        if ('status' in open) return open;
        const planned = plannedEntryOf(open.manifest, ref);
        if ('error' in planned) return invalid(planned);
        const name = title ?? planned.title;
        if (name === null) return invalid(titleNeeded(ref));
        if (ref.kind !== EntryKind.Chapter && ref.kind !== EntryKind.Note) {
            return invalid(notWritten());
        }
        const file = await this.#fileFor(open, ref.kind, planned.part, name);
        return this.#create(open, file, name, (text) =>
            attachFile(text, ref, file),
        );
    }
}

class RefusedEdit extends Error {
    constructor(readonly outcome: EditOutcome) {
        super('The edit was refused, so nothing is written');
        this.name = 'RefusedEdit';
    }
}

export class BookEditor {
    constructor(private readonly database: Queries = db) {}

    async #edit(
        author: string,
        work: (edit: BookEdit) => Promise<EditOutcome>,
    ): Promise<EditOutcome> {
        try {
            return await this.database.transaction(async (transaction) => {
                const outcome = await work(
                    new BookEdit(
                        new ContentStore(transaction),
                        new BookHistory(transaction),
                        author,
                    ),
                );
                if (outcome.status === EditStatus.Saved) return outcome;
                throw new RefusedEdit(outcome);
            });
        } catch (error) {
            if (error instanceof RefusedEdit) return error.outcome;
            throw error;
        }
    }

    apply(
        operation: StructureOperation,
        guard: ManifestGuard,
        author: string,
    ): Promise<EditOutcome> {
        return this.#edit(author, (edit) => edit.apply(operation, guard));
    }

    startBook(book: NewBook, author: string): Promise<EditOutcome> {
        return this.#edit(author, (edit) => edit.startBook(book));
    }

    startWriting(
        ref: EntryRef,
        guard: ManifestGuard,
        author: string,
        title?: string,
    ): Promise<EditOutcome> {
        return this.#edit(author, (edit) =>
            edit.startWriting(ref, guard, title),
        );
    }
}

function changedText(
    file: string,
    before: string,
    after: string,
): { readonly text?: TextChange } {
    return before === after ? {} : { text: { after, before, file } };
}

function conflict(refusal: EditRefusal, manifestSha: string): EditOutcome {
    return { ...refusal, manifestSha, status: EditStatus.Conflict };
}

function invalid({ detail, error }: EditRefusal): EditOutcome {
    return { detail, error, status: EditStatus.Invalid };
}

function isExpected(
    manifest: BookManifest,
    ref: EntryRef,
    expected: Expectation,
): boolean {
    const entry = [
        ...manifestParts(manifest),
        ...manifestChapters(manifest),
        ...manifestNotes(manifest),
    ].find(
        (candidate) =>
            candidate.kind === ref.kind && candidate.number === ref.number,
    );
    if (entry === undefined) return false;
    return entry.kind === EntryKind.Part || entry.planned
        ? expected.file === undefined &&
              spaced(expected.title ?? '') === spaced(entry.title ?? '')
        : expected.file === `${CONTENT_DIRECTORY}/${entry.file}`;
}

function partOf(manifest: BookManifest, placement: Placement): null | number {
    if (placement.position === PlacementPosition.End)
        return placement.part ?? null;
    if (placement.target.kind !== EntryKind.Chapter) return null;
    const { number } = placement.target;
    return (
        manifestChapters(manifest).find((chapter) => chapter.number === number)
            ?.part ?? null
    );
}

function plannedEntryOf(
    manifest: BookManifest,
    ref: EntryRef,
):
    | EditRefusal
    | { readonly part: null | number; readonly title: null | string } {
    const entry =
        ref.kind === EntryKind.Chapter
            ? manifestChapters(manifest).find(
                  (chapter) => chapter.number === ref.number,
              )
            : ref.kind === EntryKind.Note
              ? manifestNotes(manifest).find(
                    (note) => note.number === ref.number,
                )
              : undefined;
    if (entry === undefined) return entryGone(ref);
    if (!entry.planned) return alreadyWritten(ref, entry.file);
    return {
        part: entry.kind === EntryKind.Chapter ? entry.part : null,
        title: entry.title,
    };
}

function referenceOf(operation: StructureOperation): EntryRef | null {
    if (operation.op === StructureOp.Undo) return null;
    if (
        operation.op !== StructureOp.Insert &&
        operation.op !== StructureOp.PutBack
    ) {
        return operation.entry;
    }
    const { placement } = operation;
    if (placement.position !== PlacementPosition.End) return placement.target;
    return placement.part === undefined
        ? null
        : { kind: EntryKind.Part, number: placement.part };
}

function spaced(text: string): string {
    return text.replaceAll(/\s+/gu, ' ').trim();
}

function writtenFileOf(manifest: BookManifest, ref: EntryRef): null | string {
    const entry = writtenEntries(manifest).find(
        (candidate) =>
            candidate.kind === ref.kind && candidate.number === ref.number,
    );
    return entry?.file ?? null;
}
