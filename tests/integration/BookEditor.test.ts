import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import {
    DATABASE_TIMEOUT_MS,
    emptyTables,
    whileSomeoneElse,
} from '~tests/stubs/siteDatabase';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { compareText } from '~/lib/book/compareText';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import {
    alreadyListed,
    alreadyWritten,
    entryGone,
    fileAppeared,
    fileChanged,
    fileMissing,
    manifestChanged,
    manifestMissing,
    titleNeeded,
    undoTooLate,
} from '~/lib/book/editing/editRefusals';
import {
    type Expectation,
    type ManifestGuard,
    PlacementPosition,
    StructureOp,
    type TextChange,
} from '~/lib/book/editing/structureEdits';
import { RevisionKind } from '~/lib/book/revisionKind';
import { EntryKind } from '~/lib/book/snapshot';
import { sha256Of } from '~/server/book/atomicFiles';
import {
    BookEditor,
    type EditOutcome,
    EditStatus,
} from '~/server/book/BookEditor';
import { BookHistory } from '~/server/book/BookHistory';
import { ContentStore } from '~/server/book/ContentStore';
import { bookFiles, bookRevisions } from '~/server/db/schema';

const BOOK = `title: کتاب
firstChapter: 0
contents:
    - planned: پیش از کاشت
    - part: خاک و آب باغچه
      chapters:
          - planned: نور و سایه
          - part-1/one.md
    - note: یادداشت گیاه‌شناختی مستقل
      planned: true
`;

const ONE_FILE = 'content/book/part-1/one.md';
const ONE = '# یکم\n\nمتن.\n';
const ONE_RENAMED = '# نخستین\n\nمتن.\n';

const AUTHOR = 'باغبان';
const SAVED = { author: 'همسایه', kind: RevisionKind.Saved };
const NEW_CHAPTER = 'content/book/khak-va-ab-baghcheh/nur-va-sayeh.md';
const SHADE = { kind: EntryKind.Chapter, number: 1 } as const;
const isDockerReady = await ThrowawayPostgres.isAvailable();

function rowOf(text: string) {
    return { sha256: sha256Of(text), text };
}

function seen(expected: Expectation = {}): ManifestGuard {
    return { expect: expected, manifestSha: sha256Of(BOOK) };
}

const remove = (editor: BookEditor) =>
    editor.apply(
        {
            entry: { kind: EntryKind.Chapter, number: 2 },
            op: StructureOp.Remove,
        },
        seen({ file: ONE_FILE }),
        AUTHOR,
    );
const shaOf = (outcome: EditOutcome): string => {
    if (outcome.status !== EditStatus.Saved) {
        throw new Error(outcome.error);
    }
    return outcome.manifestSha;
};
const textIn = (outcome: EditOutcome): TextChange => {
    if (outcome.status !== EditStatus.Saved || outcome.text === undefined) {
        throw new Error('no text was changed');
    }
    return outcome.text;
};
const renameOne = (editor: BookEditor) =>
    editor.apply(
        {
            entry: { kind: EntryKind.Chapter, number: 2 },
            op: StructureOp.Rename,
            title: 'نخستین',
        },
        seen({ file: ONE_FILE }),
        AUTHOR,
    );
const undo = (
    editor: BookEditor,
    manifestSha: string,
    {
        text,
        to = sha256Of(BOOK),
    }: { readonly text?: TextChange; readonly to?: string } = {},
) =>
    editor.apply(
        { op: StructureOp.Undo, to, ...(text && { text }) },
        { expect: {}, manifestSha },
        AUTHOR,
    );
const putBack = (
    editor: BookEditor,
    manifestSha: string,
    entry: { kind: EntryKind.Chapter | EntryKind.Note; label?: string },
) =>
    editor.apply(
        {
            entry: { file: ONE_FILE, ...entry },
            op: StructureOp.PutBack,
            placement: {
                position: PlacementPosition.After,
                target: { kind: EntryKind.Chapter, number: 0 },
            },
        },
        { expect: { title: 'پیش از کاشت' }, manifestSha },
        AUTHOR,
    );

describe.skipIf(!isDockerReady)(
    'editing the structure in Postgres (needs Docker)',
    () => {
        let database: SampleDatabase;
        let store: ContentStore;
        let editor: BookEditor;

        beforeAll(async () => {
            database = await startEmptyDatabase();
            store = new ContentStore(database.queries);
            editor = new BookEditor(database.queries);
        }, DATABASE_TIMEOUT_MS);

        beforeEach(async () => {
            await emptyTables(database.queries);
            const imported = { author: 'import', kind: RevisionKind.Imported };
            await store.write(MANIFEST_FILE, BOOK, null, imported);
            await store.write(ONE_FILE, ONE, null, imported);
        });

        afterAll(async () => {
            await database.stop();
        }, DATABASE_TIMEOUT_MS);

        const textOf = async (file: string): Promise<null | string> => {
            const stored = await store.read(file);
            return stored?.text ?? null;
        };
        const manifest = () => textOf(MANIFEST_FILE);
        const countRevisions = () => database.queries.$count(bookRevisions);

        describe('BookEditor.startBook', () => {
            const NEW_BOOK = { chapter: 'خاک زنده', title: 'باغ من' };
            const FIRST_FILE = 'content/book/chapters/khak-zndeh.md';

            it('makes the order of the book together with its first chapter', async () => {
                await emptyTables(database.queries);

                const outcome = await editor.startBook(NEW_BOOK, AUTHOR);
                const text = (await manifest()) ?? '';

                expect(text).toBe(
                    'title: باغ من\nfirstChapter: 0\ncontents:\n    - chapters/khak-zndeh.md\n',
                );
                expect(outcome).toEqual({
                    file: FIRST_FILE,
                    manifestSha: sha256Of(text),
                    status: EditStatus.Saved,
                });
                await expect(textOf(FIRST_FILE)).resolves.toBe('# خاک زنده\n');
                const revisions = await database.queries
                    .select({
                        author: bookRevisions.author,
                        kind: bookRevisions.kind,
                    })
                    .from(bookRevisions);
                expect(revisions).toEqual([
                    { author: AUTHOR, kind: RevisionKind.Created },
                    { author: AUTHOR, kind: RevisionKind.Created },
                ]);
            });

            it('leaves a book that exists alone', async () => {
                const before = await countRevisions();

                await expect(
                    editor.startBook(NEW_BOOK, AUTHOR),
                ).resolves.toEqual({
                    ...manifestChanged(),
                    manifestSha: sha256Of(BOOK),
                    status: EditStatus.Conflict,
                });
                await expect(manifest()).resolves.toBe(BOOK);
                await expect(textOf(FIRST_FILE)).resolves.toBeNull();
                await expect(countRevisions()).resolves.toBe(before);
            });

            it('makes one book when two writers start at the same moment', async () => {
                await emptyTables(database.queries);

                const outcomes = await Promise.all([
                    editor.startBook(NEW_BOOK, AUTHOR),
                    editor.startBook({ chapter: 'آب', title: 'باغ' }, 'همسایه'),
                ]);

                expect(
                    outcomes.filter(
                        ({ status }) => status === EditStatus.Saved,
                    ),
                ).toHaveLength(1);
                await expect(store.list()).resolves.toHaveLength(2);
            });

            it('keeps a loose text that has the same name', async () => {
                await emptyTables(database.queries);
                await store.write(FIRST_FILE, ONE, null, SAVED);

                await expect(
                    editor.startBook(NEW_BOOK, AUTHOR),
                ).resolves.toMatchObject({
                    file: 'content/book/chapters/khak-zndeh-2.md',
                    status: EditStatus.Saved,
                });
                await expect(textOf(FIRST_FILE)).resolves.toBe(ONE);
            });
        });

        describe('BookEditor.apply', () => {
            it('adds a planned chapter and reports the new book.yml version', async () => {
                const outcome = await editor.apply(
                    {
                        entry: { kind: EntryKind.Chapter, title: 'تازه' },
                        op: StructureOp.Insert,
                        placement: {
                            position: PlacementPosition.After,
                            target: { kind: EntryKind.Chapter, number: 0 },
                        },
                    },
                    seen({ title: 'پیش از کاشت' }),
                    AUTHOR,
                );
                const text = (await manifest()) ?? '';

                expect(outcome).toEqual({
                    manifestSha: sha256Of(text),
                    status: EditStatus.Saved,
                });
                expect(text).toContain(
                    '    - planned: پیش از کاشت\n    - planned: تازه\n',
                );
            });

            it('starts a new written chapter in a file named after its title', async () => {
                const outcome = await editor.apply(
                    {
                        entry: {
                            kind: EntryKind.Chapter,
                            title: 'گلدان‌ها',
                            write: true,
                        },
                        op: StructureOp.Insert,
                        placement: { part: 1, position: PlacementPosition.End },
                    },
                    seen({ title: 'خاک و آب باغچه' }),
                    AUTHOR,
                );
                const file = 'content/book/khak-va-ab-baghcheh/gldan-ha.md';

                expect(outcome).toMatchObject({
                    file,
                    status: EditStatus.Saved,
                });
                await expect(textOf(file)).resolves.toBe('# گلدان‌ها\n');
                await expect(manifest()).resolves.toContain(
                    '          - khak-va-ab-baghcheh/gldan-ha.md\n',
                );
            });

            it('adds at the end of the book whatever the page expected, since nothing there has a number', async () => {
                await expect(
                    editor.apply(
                        {
                            entry: { kind: EntryKind.Part, title: 'بخش دو' },
                            op: StructureOp.Insert,
                            placement: { position: PlacementPosition.End },
                        },
                        seen({ file: 'content/book/none.md' }),
                        AUTHOR,
                    ),
                ).resolves.toMatchObject({ status: EditStatus.Saved });
            });

            it('refuses to add next to an entry, or into a part, that is not the one the page showed', async () => {
                const outcomes = await Promise.all([
                    editor.apply(
                        {
                            entry: { kind: EntryKind.Chapter, title: 'تازه' },
                            op: StructureOp.Insert,
                            placement: {
                                position: PlacementPosition.Before,
                                target: { kind: EntryKind.Chapter, number: 2 },
                            },
                        },
                        seen({ file: 'content/book/part-1/other.md' }),
                        AUTHOR,
                    ),
                    editor.apply(
                        {
                            entry: { kind: EntryKind.Chapter, title: 'تازه' },
                            op: StructureOp.Insert,
                            placement: {
                                part: 1,
                                position: PlacementPosition.End,
                            },
                        },
                        seen({ title: 'بخش دیگر' }),
                        AUTHOR,
                    ),
                ]);

                expect(outcomes).toEqual([
                    {
                        ...manifestChanged(),
                        manifestSha: sha256Of(BOOK),
                        status: EditStatus.Conflict,
                    },
                    {
                        ...manifestChanged(),
                        manifestSha: sha256Of(BOOK),
                        status: EditStatus.Conflict,
                    },
                ]);
                await expect(manifest()).resolves.toBe(BOOK);
            });

            it('refuses to edit a book.yml that changed since the page was loaded', async () => {
                await store.write(
                    MANIFEST_FILE,
                    `${BOOK}# همسایه\n`,
                    sha256Of(BOOK),
                    SAVED,
                );

                await expect(
                    editor.apply(
                        {
                            entry: { kind: EntryKind.Chapter, number: 0 },
                            op: StructureOp.Remove,
                        },
                        seen({ title: 'پیش از کاشت' }),
                        AUTHOR,
                    ),
                ).resolves.toEqual({
                    ...manifestChanged(),
                    manifestSha: sha256Of(`${BOOK}# همسایه\n`),
                    status: EditStatus.Conflict,
                });
                await expect(manifest()).resolves.toBe(`${BOOK}# همسایه\n`);
            });

            it.each([
                [
                    'a written chapter in another file',
                    { kind: EntryKind.Chapter, number: 2 },
                    { file: 'content/book/part-1/other.md' },
                ],
                [
                    'a written chapter known only by its title',
                    { kind: EntryKind.Chapter, number: 2 },
                    { title: 'یکم' },
                ],
                [
                    'a planned chapter with another title',
                    { kind: EntryKind.Chapter, number: 1 },
                    { title: 'نور قدیم' },
                ],
                [
                    'a planned chapter the page thought was written',
                    { kind: EntryKind.Chapter, number: 1 },
                    { file: ONE_FILE, title: 'نور و سایه' },
                ],
                [
                    'a titled planned chapter the page showed untitled',
                    { kind: EntryKind.Chapter, number: 0 },
                    {},
                ],
                [
                    'a part with another title',
                    { kind: EntryKind.Part, number: 1 },
                    { title: 'بخش دیگر' },
                ],
                [
                    'an untitled planned note the page showed titled',
                    { kind: EntryKind.Note, number: 1 },
                    { title: 'از خاک تا گلدان' },
                ],
                [
                    'an entry that is no longer there',
                    { kind: EntryKind.Chapter, number: 45 },
                    {},
                ],
            ])(
                'refuses to touch %s',
                async (_, entry, expected: Expectation) => {
                    await expect(
                        editor.apply(
                            { entry, op: StructureOp.Remove },
                            seen(expected),
                            AUTHOR,
                        ),
                    ).resolves.toEqual({
                        ...manifestChanged(),
                        manifestSha: sha256Of(BOOK),
                        status: EditStatus.Conflict,
                    });
                    await expect(manifest()).resolves.toBe(BOOK);
                },
            );

            it.each([
                [
                    'a written chapter by its file, whatever its title',
                    { kind: EntryKind.Chapter, number: 2 },
                    { file: ONE_FILE, title: 'عنوانی دیگر' },
                ],
                [
                    'a planned chapter by its title',
                    { kind: EntryKind.Chapter, number: 0 },
                    { title: 'پیش از کاشت' },
                ],
                [
                    'a part by its title, however it is spaced',
                    { kind: EntryKind.Part, number: 1 },
                    { title: ' خاک  و آب\nباغچه ' },
                ],
                [
                    'an untitled planned note shown without a title',
                    { kind: EntryKind.Note, number: 1 },
                    {},
                ],
                [
                    'an untitled planned note shown with an empty title',
                    { kind: EntryKind.Note, number: 1 },
                    { title: '' },
                ],
            ])('recognises %s', async (_, entry, expected: Expectation) => {
                await expect(
                    editor.apply(
                        { entry, op: StructureOp.Remove },
                        seen(expected),
                        AUTHOR,
                    ),
                ).resolves.toMatchObject({ status: EditStatus.Saved });
                await expect(manifest()).resolves.not.toBe(BOOK);
            });

            it('explains an operation that cannot be done', async () => {
                await expect(
                    editor.apply(
                        {
                            entry: { kind: EntryKind.Chapter, number: 2 },
                            op: StructureOp.Move,
                            placement: {
                                position: PlacementPosition.Before,
                                target: { kind: EntryKind.Chapter, number: 45 },
                            },
                        },
                        seen({ file: ONE_FILE }),
                        AUTHOR,
                    ),
                ).resolves.toEqual({
                    ...entryGone({ kind: EntryKind.Chapter, number: 45 }),
                    status: EditStatus.Invalid,
                });
            });

            it('renames a written chapter in its file and leaves book.yml alone', async () => {
                await expect(
                    editor.apply(
                        {
                            entry: { kind: EntryKind.Chapter, number: 2 },
                            op: StructureOp.Rename,
                            title: 'نخستین',
                        },
                        seen({ file: ONE_FILE }),
                        AUTHOR,
                    ),
                ).resolves.toEqual({
                    manifestSha: sha256Of(BOOK),
                    status: EditStatus.Saved,
                    text: {
                        after: sha256Of(ONE_RENAMED),
                        before: sha256Of(ONE),
                        file: ONE_FILE,
                    },
                });
                await expect(textOf(ONE_FILE)).resolves.toBe(ONE_RENAMED);
                await expect(manifest()).resolves.toBe(BOOK);
            });

            it('removes an entry from book.yml but keeps its file', async () => {
                await editor.apply(
                    {
                        entry: { kind: EntryKind.Chapter, number: 2 },
                        op: StructureOp.Remove,
                    },
                    seen({ file: ONE_FILE }),
                    AUTHOR,
                );

                await expect(manifest()).resolves.not.toContain(
                    'part-1/one.md',
                );
                await expect(textOf(ONE_FILE)).resolves.toBe('# یکم\n\nمتن.\n');
            });
        });

        describe('undoing and putting back', () => {
            it('brings the exact order of before the edit back as a new version', async () => {
                const undone = await undo(editor, shaOf(await remove(editor)));

                expect(shaOf(undone)).toBe(sha256Of(BOOK));
                await expect(manifest()).resolves.toBe(BOOK);
                const versions = await new BookHistory(
                    database.queries,
                ).versions(MANIFEST_FILE);
                expect(versions.map(({ kind }) => kind)).toEqual([
                    RevisionKind.Restored,
                    RevisionKind.Saved,
                    RevisionKind.Imported,
                ]);
            });

            it('brings the old title back in the text, as a new version', async () => {
                const renamed = await renameOne(editor);

                const undone = await undo(editor, shaOf(renamed), {
                    text: textIn(renamed),
                });

                expect(undone).toEqual({
                    manifestSha: sha256Of(BOOK),
                    status: EditStatus.Saved,
                    text: {
                        after: sha256Of(ONE),
                        before: sha256Of(ONE_RENAMED),
                        file: ONE_FILE,
                    },
                });
                await expect(textOf(ONE_FILE)).resolves.toBe(ONE);
                const history = new BookHistory(database.queries);
                const versions = await history.versions(ONE_FILE);
                expect(versions.map(({ kind }) => kind)).toEqual([
                    RevisionKind.Restored,
                    RevisionKind.Saved,
                    RevisionKind.Imported,
                ]);
                await expect(
                    history.versions(MANIFEST_FILE),
                ).resolves.toHaveLength(1);
            });

            it('keeps what was written after a rename instead of undoing it', async () => {
                const renamed = await renameOne(editor);
                const later = `${ONE_RENAMED}\nبند تازه.\n`;
                await store.write(
                    ONE_FILE,
                    later,
                    sha256Of(ONE_RENAMED),
                    SAVED,
                );

                await expect(
                    undo(editor, shaOf(renamed), { text: textIn(renamed) }),
                ).resolves.toEqual({
                    ...undoTooLate(),
                    status: EditStatus.Invalid,
                });
                await expect(textOf(ONE_FILE)).resolves.toBe(later);
            });

            it('undoes nothing over a text that is being saved at that moment', async () => {
                const renamed = await renameOne(editor);
                const later = `${ONE_RENAMED}\nبند تازه.\n`;

                await expect(
                    whileSomeoneElse(
                        database.queries,
                        (theirs) =>
                            theirs
                                .update(bookFiles)
                                .set(rowOf(later))
                                .where(eq(bookFiles.path, ONE_FILE)),
                        () =>
                            undo(editor, shaOf(renamed), {
                                text: textIn(renamed),
                            }),
                    ),
                ).resolves.toEqual({
                    ...undoTooLate(),
                    status: EditStatus.Invalid,
                });
                await expect(textOf(ONE_FILE)).resolves.toBe(later);
            });

            it('undoes a rename once when it is asked twice at the same moment', async () => {
                const renamed = await renameOne(editor);
                const ask = () =>
                    undo(editor, shaOf(renamed), { text: textIn(renamed) });

                const outcomes = await Promise.all([ask(), ask()]);

                expect(outcomes.map(({ status }) => status)).toEqual([
                    EditStatus.Saved,
                    EditStatus.Saved,
                ]);
                await expect(textOf(ONE_FILE)).resolves.toBe(ONE);
                await expect(
                    new BookHistory(database.queries).versions(ONE_FILE),
                ).resolves.toHaveLength(3);
            });

            it('undoes the name and the title of a note together or not at all', async () => {
                const back = await putBack(
                    editor,
                    shaOf(await remove(editor)),
                    {
                        kind: EntryKind.Note,
                        label: 'یادداشت خاک',
                    },
                );
                const before = await manifest();
                const renamed = await editor.apply(
                    {
                        entry: { kind: EntryKind.Note, number: 1 },
                        label: 'یادداشت آب',
                        op: StructureOp.Rename,
                        title: 'نخستین',
                    },
                    { expect: { file: ONE_FILE }, manifestSha: shaOf(back) },
                    AUTHOR,
                );
                const after = await manifest();
                const stale = { ...textIn(renamed), after: 'a'.repeat(64) };

                await expect(
                    undo(editor, shaOf(renamed), {
                        text: stale,
                        to: shaOf(back),
                    }),
                ).resolves.toMatchObject({ status: EditStatus.Invalid });
                await expect(manifest()).resolves.toBe(after);
                await expect(textOf(ONE_FILE)).resolves.toBe(ONE_RENAMED);

                await undo(editor, shaOf(renamed), {
                    text: textIn(renamed),
                    to: shaOf(back),
                });
                await expect(manifest()).resolves.toBe(before);
                await expect(textOf(ONE_FILE)).resolves.toBe(ONE);
            });

            it('undoes nothing once the book changed again', async () => {
                const removed = shaOf(await remove(editor));
                await editor.apply(
                    {
                        entry: { kind: EntryKind.Chapter, title: 'تازه' },
                        op: StructureOp.Insert,
                        placement: { position: PlacementPosition.End },
                    },
                    { expect: {}, manifestSha: removed },
                    AUTHOR,
                );
                const later = await manifest();
                const refused = {
                    ...undoTooLate(),
                    status: EditStatus.Invalid,
                };

                await expect(undo(editor, removed)).resolves.toEqual(refused);
                await expect(
                    undo(editor, sha256Of(later ?? ''), { to: 'a'.repeat(64) }),
                ).resolves.toEqual(refused);
                await expect(manifest()).resolves.toBe(later);
            });

            it('puts a chapter back where it is asked and keeps later changes', async () => {
                const added = await editor.apply(
                    {
                        entry: { kind: EntryKind.Chapter, title: 'تازه' },
                        op: StructureOp.Insert,
                        placement: { position: PlacementPosition.End },
                    },
                    { expect: {}, manifestSha: shaOf(await remove(editor)) },
                    AUTHOR,
                );

                const back = await putBack(editor, shaOf(added), {
                    kind: EntryKind.Chapter,
                });

                const text = (await manifest()) ?? '';
                expect(shaOf(back)).toBe(sha256Of(text));
                expect(text).toContain(
                    '    - planned: پیش از کاشت\n    - part-1/one.md\n',
                );
                expect(text).toContain('    - planned: تازه\n');
                await expect(textOf(ONE_FILE)).resolves.toBe(ONE);
            });

            it('puts a note back with its label, and remembers that it was one', async () => {
                const back = await putBack(
                    editor,
                    shaOf(await remove(editor)),
                    {
                        kind: EntryKind.Note,
                        label: 'یادداشت خاک',
                    },
                );
                await expect(manifest()).resolves.toContain(
                    '    - note: یادداشت خاک\n      file: part-1/one.md\n',
                );
                const history = new BookHistory(database.queries);
                await expect(
                    history.looseTexts([ONE_FILE], []),
                ).resolves.toEqual({
                    looseNotes: {},
                    titles: {},
                });

                await editor.apply(
                    {
                        entry: { kind: EntryKind.Note, number: 1 },
                        op: StructureOp.Remove,
                    },
                    { expect: { file: ONE_FILE }, manifestSha: shaOf(back) },
                    AUTHOR,
                );
                await expect(
                    history.looseTexts([ONE_FILE], []),
                ).resolves.toEqual({
                    looseNotes: { [ONE_FILE]: 'یادداشت خاک' },
                    titles: { [ONE_FILE]: 'یکم' },
                });
            });

            it('refuses a text that is in the book already or does not exist', async () => {
                await expect(
                    putBack(editor, sha256Of(BOOK), {
                        kind: EntryKind.Chapter,
                    }),
                ).resolves.toEqual({
                    ...alreadyListed(ONE_FILE),
                    status: EditStatus.Invalid,
                });
                await store.discard(ONE_FILE, sha256Of(ONE), AUTHOR);
                await expect(
                    putBack(editor, sha256Of(BOOK), {
                        kind: EntryKind.Chapter,
                    }),
                ).resolves.toEqual({
                    ...fileMissing(ONE_FILE),
                    status: EditStatus.Invalid,
                });
            });
        });

        describe('BookEditor.startWriting', () => {
            it('gives a planned chapter its file, titled from book.yml', async () => {
                const outcome = await editor.startWriting(
                    { kind: EntryKind.Chapter, number: 1 },
                    seen({ title: 'نور و سایه' }),
                    AUTHOR,
                );

                expect(outcome).toMatchObject({
                    file: 'content/book/khak-va-ab-baghcheh/nur-va-sayeh.md',
                    status: EditStatus.Saved,
                });
                await expect(manifest()).resolves.toContain(
                    '          - khak-va-ab-baghcheh/nur-va-sayeh.md\n',
                );
            });

            it('needs a title for an untitled planned note and puts notes in their own folder', async () => {
                await expect(
                    editor.startWriting(
                        { kind: EntryKind.Note, number: 1 },
                        seen(),
                        AUTHOR,
                    ),
                ).resolves.toEqual({
                    ...titleNeeded({ kind: EntryKind.Note, number: 1 }),
                    status: EditStatus.Invalid,
                });
                await expect(
                    editor.startWriting(
                        { kind: EntryKind.Note, number: 1 },
                        seen(),
                        AUTHOR,
                        'از خاک تا گلدان',
                    ),
                    AUTHOR,
                ).resolves.toMatchObject({
                    file: 'content/book/notes/az-khak-ta-gldan.md',
                    status: EditStatus.Saved,
                });
                await expect(manifest()).resolves.toContain(
                    '    - note: یادداشت گیاه‌شناختی مستقل\n      file: notes/az-khak-ta-gldan.md\n',
                );
            });

            it('does not start a chapter that is already written', async () => {
                await expect(
                    editor.startWriting(
                        { kind: EntryKind.Chapter, number: 2 },
                        seen({ file: ONE_FILE }),
                        AUTHOR,
                    ),
                ).resolves.toEqual({
                    ...alreadyWritten(
                        { kind: EntryKind.Chapter, number: 2 },
                        'part-1/one.md',
                    ),
                    status: EditStatus.Invalid,
                });
            });

            it('refuses when book.yml or the planned entry changed since the page was loaded', async () => {
                const renamed = await editor.startWriting(
                    { kind: EntryKind.Chapter, number: 1 },
                    seen({ title: 'نور قدیم' }),
                    AUTHOR,
                );
                const stale = await editor.startWriting(
                    { kind: EntryKind.Chapter, number: 1 },
                    {
                        expect: { title: 'نور و سایه' },
                        manifestSha: sha256Of('old'),
                    },
                    AUTHOR,
                );

                expect([renamed, stale]).toEqual([
                    {
                        ...manifestChanged(),
                        manifestSha: sha256Of(BOOK),
                        status: EditStatus.Conflict,
                    },
                    {
                        ...manifestChanged(),
                        manifestSha: sha256Of(BOOK),
                        status: EditStatus.Conflict,
                    },
                ]);
                await expect(manifest()).resolves.toBe(BOOK);
            });
        });

        describe('BookEditor and book.yml that cannot be edited', () => {
            it('explains a missing or broken book.yml', async () => {
                await store.discard(MANIFEST_FILE, sha256Of(BOOK), AUTHOR);
                const missing = await editor.apply(
                    {
                        entry: { kind: EntryKind.Chapter, number: 0 },
                        op: StructureOp.Remove,
                    },
                    seen({ title: 'پیش از کاشت' }),
                    AUTHOR,
                );
                await store.write(MANIFEST_FILE, 'title: [\n', null, SAVED);
                const broken = await editor.apply(
                    {
                        entry: { kind: EntryKind.Chapter, number: 0 },
                        op: StructureOp.Remove,
                    },
                    {
                        expect: { title: 'پیش از کاشت' },
                        manifestSha: sha256Of('title: [\n'),
                    },
                    AUTHOR,
                );

                expect(missing).toEqual({
                    ...manifestMissing(),
                    status: EditStatus.Invalid,
                });
                expect(broken).toMatchObject({ status: EditStatus.Invalid });
                expect(broken).toHaveProperty(
                    'error',
                    expect.stringMatching(/^Fix book\.yml first: /u),
                );
            });
        });

        describe('BookEditor and the history', () => {
            it('records the author of both files that one edit writes', async () => {
                await editor.startWriting(
                    SHADE,
                    seen({ title: 'نور و سایه' }),
                    AUTHOR,
                );

                const history = new BookHistory(database.queries);
                await expect(
                    history.versions(NEW_CHAPTER),
                ).resolves.toMatchObject([
                    { author: AUTHOR, kind: RevisionKind.Created },
                ]);
                await expect(
                    history.versions(MANIFEST_FILE),
                ).resolves.toMatchObject([
                    { author: AUTHOR, kind: RevisionKind.Saved },
                    { author: 'import', kind: RevisionKind.Imported },
                ]);
            });

            it('renames a written note in its file and its label in book.yml', async () => {
                const started = await editor.startWriting(
                    { kind: EntryKind.Note, number: 1 },
                    seen(),
                    AUTHOR,
                    'از خاک تا گلدان',
                );
                if (started.status !== EditStatus.Saved)
                    throw new Error('not saved');
                const file = 'content/book/notes/az-khak-ta-gldan.md';

                const renamed = await editor.apply(
                    {
                        entry: { kind: EntryKind.Note, number: 1 },
                        label: 'یادداشت کوتاه',
                        op: StructureOp.Rename,
                        title: 'گلدان',
                    },
                    { expect: { file }, manifestSha: started.manifestSha },
                    AUTHOR,
                );

                expect(renamed).toMatchObject({
                    status: EditStatus.Saved,
                    text: { file },
                });
                await expect(textOf(file)).resolves.toBe('# گلدان\n');
                await expect(manifest()).resolves.toContain(
                    '    - note: یادداشت کوتاه\n      file: notes/az-khak-ta-gldan.md\n',
                );
            });

            it('leaves no version behind when it refuses', async () => {
                const before = await countRevisions();

                await editor.apply(
                    {
                        entry: {
                            kind: EntryKind.Chapter,
                            title: 'تازه',
                            write: true,
                        },
                        op: StructureOp.Insert,
                        placement: { part: 9, position: PlacementPosition.End },
                    },
                    seen(),
                    AUTHOR,
                );
                await editor.startWriting(
                    SHADE,
                    seen({ title: 'دیگر' }),
                    AUTHOR,
                );

                await expect(countRevisions()).resolves.toBe(before);
                await expect(store.list()).resolves.toEqual([
                    MANIFEST_FILE,
                    ONE_FILE,
                ]);
            });

            it('takes back the new chapter when book.yml cannot be saved', async () => {
                const before = await countRevisions();
                await database.queries.execute(
                    sql`alter table ${bookFiles} add constraint refuse_manifest check (text not like '%nur-va-sayeh.md%')`,
                );
                try {
                    await expect(
                        editor.startWriting(
                            SHADE,
                            seen({ title: 'نور و سایه' }),
                            AUTHOR,
                        ),
                    ).rejects.toThrow();
                } finally {
                    await database.queries.execute(
                        sql`alter table ${bookFiles} drop constraint refuse_manifest`,
                    );
                }

                await expect(textOf(NEW_CHAPTER)).resolves.toBeNull();
                await expect(manifest()).resolves.toBe(BOOK);
                await expect(countRevisions()).resolves.toBe(before);
            });
        });

        describe('BookEditor and changes made meanwhile', () => {
            it('lets one of two edits of the same book.yml win', async () => {
                const outcomes = await Promise.all(
                    ['بام', 'حیاط'].map((title) =>
                        editor.apply(
                            {
                                entry: { kind: EntryKind.Part, title },
                                op: StructureOp.Insert,
                                placement: { position: PlacementPosition.End },
                            },
                            seen(),
                            AUTHOR,
                        ),
                    ),
                );

                const text = (await manifest()) ?? '';
                expect(
                    outcomes.map(({ status }) => status).toSorted(compareText),
                ).toEqual([EditStatus.Conflict, EditStatus.Saved]);
                expect(
                    outcomes.find(
                        ({ status }) => status === EditStatus.Conflict,
                    ),
                ).toEqual({
                    ...manifestChanged(),
                    manifestSha: sha256Of(text),
                    status: EditStatus.Conflict,
                });
                expect(text.includes('بام')).not.toBe(text.includes('حیاط'));
            });

            it('waits for someone who is saving book.yml and then answers with the newer sha', async () => {
                const newer = `${BOOK}# meanwhile\n`;

                await expect(
                    whileSomeoneElse(
                        database.queries,
                        (theirs) =>
                            theirs
                                .update(bookFiles)
                                .set(rowOf(newer))
                                .where(eq(bookFiles.path, MANIFEST_FILE)),
                        () =>
                            editor.startWriting(
                                SHADE,
                                seen({ title: 'نور و سایه' }),
                                AUTHOR,
                            ),
                    ),
                ).resolves.toEqual({
                    ...manifestChanged(),
                    manifestSha: sha256Of(newer),
                    status: EditStatus.Conflict,
                });
                await expect(manifest()).resolves.toBe(newer);
                await expect(textOf(NEW_CHAPTER)).resolves.toBeNull();
            });

            it('explains that book.yml is gone when it disappears meanwhile', async () => {
                await expect(
                    whileSomeoneElse(
                        database.queries,
                        (theirs) =>
                            theirs
                                .delete(bookFiles)
                                .where(eq(bookFiles.path, MANIFEST_FILE)),
                        () =>
                            editor.startWriting(
                                SHADE,
                                seen({ title: 'نور و سایه' }),
                                AUTHOR,
                            ),
                    ),
                ).resolves.toEqual({
                    ...manifestMissing(),
                    status: EditStatus.Invalid,
                });
            });

            it('keeps a chapter whose text changed meanwhile', async () => {
                await expect(
                    whileSomeoneElse(
                        database.queries,
                        (theirs) =>
                            theirs
                                .update(bookFiles)
                                .set(rowOf('# دیگر\n'))
                                .where(eq(bookFiles.path, ONE_FILE)),
                        () =>
                            editor.apply(
                                {
                                    entry: {
                                        kind: EntryKind.Chapter,
                                        number: 2,
                                    },
                                    op: StructureOp.Rename,
                                    title: 'نخستین',
                                },
                                seen({ file: ONE_FILE }),
                                AUTHOR,
                            ),
                    ),
                ).resolves.toEqual({
                    ...fileChanged(ONE_FILE),
                    manifestSha: sha256Of(BOOK),
                    status: EditStatus.Conflict,
                });
                await expect(textOf(ONE_FILE)).resolves.toBe('# دیگر\n');
            });

            it('keeps a file that appeared meanwhile where a new chapter was to start', async () => {
                await expect(
                    whileSomeoneElse(
                        database.queries,
                        (theirs) =>
                            theirs.insert(bookFiles).values({
                                ...rowOf('# نوشته دیگری\n'),
                                path: NEW_CHAPTER,
                            }),
                        () =>
                            editor.startWriting(
                                SHADE,
                                seen({ title: 'نور و سایه' }),
                                AUTHOR,
                            ),
                    ),
                ).resolves.toEqual({
                    ...fileAppeared(NEW_CHAPTER),
                    manifestSha: sha256Of(BOOK),
                    status: EditStatus.Conflict,
                });
                await expect(textOf(NEW_CHAPTER)).resolves.toBe(
                    '# نوشته دیگری\n',
                );
                await expect(manifest()).resolves.toBe(BOOK);
            });

            it('never reuses the name of a file that book.yml does not list', async () => {
                await store.write(NEW_CHAPTER, '# کهنه\n', null, SAVED);

                await expect(
                    editor.startWriting(
                        SHADE,
                        seen({ title: 'نور و سایه' }),
                        AUTHOR,
                    ),
                ).resolves.toMatchObject({
                    file: 'content/book/khak-va-ab-baghcheh/nur-va-sayeh-2.md',
                    status: EditStatus.Saved,
                });
                await expect(textOf(NEW_CHAPTER)).resolves.toBe('# کهنه\n');
            });
        });
    },
);
