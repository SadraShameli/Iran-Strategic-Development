import 'server-only';

import {
    CONTENT_DIRECTORY,
    MANIFEST_FILE,
    retitled,
} from '~/lib/book/editing/contentPath';
import {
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
} from '~/lib/book/editing/editRefusals';
import { fileForEntry } from '~/lib/book/editing/fileNames';
import {
    attachFile,
    type EditResult,
    type EntryRef,
    insertEntry,
    moveEntry,
    type NewEntry,
    type Placement,
    Position,
    removeEntry,
    renameEntry,
} from '~/lib/book/editing/manifestEdits';
import {
    type BookManifest,
    manifestChapters,
    manifestNotes,
    manifestParts,
    parseManifest,
    writtenEntries,
} from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';
import {
    type ContentFile,
    ContentStore,
    SaveStatus,
} from '~/server/book/ContentStore';
import { db, type Queries } from '~/server/db';
import { RevisionKind } from '~/server/db/schema';

export enum EditStatus {
    Saved = 'saved',
    Conflict = 'conflict',
    Invalid = 'invalid',
}

export enum StructureOp {
    Insert = 'insert',
    Move = 'move',
    Rename = 'rename',
    Remove = 'remove',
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
      };

export interface EntryExpectation {
    readonly file?: string;
    readonly title?: string;
}

export interface ManifestGuard {
    readonly expect: EntryExpectation;
    readonly manifestSha: string;
}

export type StructureOperation =
    | {
          readonly entry: EntryRef;
          readonly label?: string;
          readonly op: StructureOp.Rename;
          readonly title?: string;
      }
    | {
          readonly entry: EntryRef;
          readonly op: StructureOp.Move;
          readonly placement: Placement;
      }
    | { readonly entry: EntryRef; readonly op: StructureOp.Remove }
    | {
          readonly entry: NewEntryRequest;
          readonly op: StructureOp.Insert;
          readonly placement: Placement;
      };

type NewEntryRequest =
    | {
          readonly kind: EntryKind.Chapter;
          readonly title: string;
          readonly write?: boolean;
      }
    | {
          readonly kind: EntryKind.Note;
          readonly label: string;
          readonly title: string;
          readonly write?: boolean;
      }
    | { readonly kind: EntryKind.Part; readonly title: string };

interface OpenManifest {
    readonly current: ContentFile;
    readonly manifest: BookManifest;
}

class BookEdit {
    constructor(
        private readonly store: ContentStore,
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
            case StructureOp.Remove: {
                return this.#save(
                    current,
                    removeEntry(current.text, operation.entry),
                );
            }
            case StructureOp.Rename: {
                return this.#rename(open, operation);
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
        const prefix = `${CONTENT_DIRECTORY}/`;
        const existing = await this.store.list();
        const taken = [
            ...existing.map((file) => file.slice(prefix.length)),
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
        entry: NewEntryRequest,
        placement: Placement,
    ): Promise<EditOutcome> {
        if (entry.kind === EntryKind.Part || entry.write !== true) {
            return this.#save(
                open.current,
                insertEntry(open.current.text, plannedOf(entry), placement),
            );
        }
        const file = await this.#fileFor(
            open,
            entry.kind,
            partOf(open.manifest, placement),
            entry.title,
        );
        const written: NewEntry =
            entry.kind === EntryKind.Chapter
                ? { file, kind: entry.kind, title: entry.title }
                : {
                      file,
                      kind: entry.kind,
                      label: entry.label,
                      title: entry.title,
                  };
        return this.#create(open, file, entry.title, (text) =>
            insertEntry(text, written, placement),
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
        const labelled =
            operation.label === undefined
                ? null
                : renameEntry(open.current.text, operation.entry, {
                      label: operation.label,
                  });
        if (labelled !== null && !labelled.ok) return invalid(labelled);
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
            labelled === null
                ? {
                      manifestSha: open.current.sha256,
                      status: EditStatus.Saved as const,
                  }
                : await this.#save(open.current, labelled);
        return outcome.status === EditStatus.Saved
            ? { ...outcome, file: repoFile }
            : outcome;
    }

    async #save(
        current: ContentFile,
        edited: EditResult,
    ): Promise<EditOutcome> {
        if (!edited.ok) return invalid(edited);
        const saved = await this.store.write(
            MANIFEST_FILE,
            edited.text,
            current.sha256,
            { author: this.author, kind: RevisionKind.Saved },
        );
        if (saved.status === SaveStatus.Saved) {
            return { manifestSha: saved.sha256, status: EditStatus.Saved };
        }
        return saved.current === null
            ? invalid(manifestMissing())
            : conflict(manifestChanged(), saved.current.sha256);
    }

    async apply(
        operation: StructureOperation,
        guard: ManifestGuard,
    ): Promise<EditOutcome> {
        const open = await this.#open(guard, referenceOf(operation));
        return 'status' in open ? open : this.#apply(open, operation);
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
                    new BookEdit(new ContentStore(transaction), author),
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

function conflict(refusal: EditRefusal, manifestSha: string): EditOutcome {
    return { ...refusal, manifestSha, status: EditStatus.Conflict };
}

function invalid({ detail, error }: EditRefusal): EditOutcome {
    return { detail, error, status: EditStatus.Invalid };
}

function isExpected(
    manifest: BookManifest,
    ref: EntryRef,
    expected: EntryExpectation,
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
    if (placement.position === Position.End) return placement.part ?? null;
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

function plannedOf(entry: NewEntryRequest): NewEntry {
    switch (entry.kind) {
        case EntryKind.Chapter: {
            return { kind: entry.kind, title: entry.title };
        }
        case EntryKind.Note: {
            return { kind: entry.kind, label: entry.label, title: entry.title };
        }
        case EntryKind.Part: {
            return { kind: entry.kind, title: entry.title };
        }
    }
}

function referenceOf(operation: StructureOperation): EntryRef | null {
    if (operation.op !== StructureOp.Insert) return operation.entry;
    const { placement } = operation;
    if (placement.position !== Position.End) return placement.target;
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
