import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { DATABASE_TIMEOUT_MS, emptyTables } from '~tests/stubs/siteDatabase';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import {
    type Expectation,
    PlacementPosition,
    StructureOp,
    type StructureOperation,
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
import { TranslationImporter } from '~/server/book/TranslationImporter';
import { bookRevisions } from '~/server/db/schema';

const BOOK = `title: باغ
firstChapter: 0
contents:
    - soil.md
    - planned: آب
    - note: یادداشت
      file: note.md
`;
const SOIL_IN_ENGLISH = `    - file: soil.md
      titles:
          en: Soil
`;
const AUTHOR = 'باغبان';
const END = { position: PlacementPosition.End } as const;
const SOIL = { kind: EntryKind.Chapter, number: 0 } as const;
const WATER = { kind: EntryKind.Chapter, number: 1 } as const;
const NOTE = { kind: EntryKind.Note, number: 1 } as const;
const isDockerReady = await ThrowawayPostgres.isAvailable();
const folder = await mkdtemp(path.join(tmpdir(), 'titles-'));

function saved(outcome: EditOutcome) {
    if (outcome.status !== EditStatus.Saved) throw new Error(outcome.error);
    return outcome;
}

describe.skipIf(!isDockerReady)(
    'translated titles in Postgres (needs Docker)',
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
            await store.write(
                'content/book/soil.md',
                '# خاک\n',
                null,
                imported,
            );
            await store.write(
                'content/book/note.md',
                '# روش\n',
                null,
                imported,
            );
        });

        afterAll(async () => {
            await rm(folder, { force: true, recursive: true });
            await database.stop();
        }, DATABASE_TIMEOUT_MS);

        const manifest = async (): Promise<string> => {
            const stored = await store.read(MANIFEST_FILE);
            return stored?.text ?? '';
        };
        const apply = async (
            operation: StructureOperation,
            expect: Expectation,
        ) =>
            saved(
                await editor.apply(
                    operation,
                    { expect, manifestSha: sha256Of(await manifest()) },
                    AUTHOR,
                ),
            );
        const countRevisions = () => database.queries.$count(bookRevisions);

        describe('BookEditor', () => {
            const translateSoil = () =>
                apply(
                    {
                        entry: SOIL,
                        op: StructureOp.Rename,
                        titles: { en: 'Soil' },
                    },
                    { file: 'content/book/soil.md' },
                );

            it('adds a translation in one revision, and takes the last one away again', async () => {
                const before = await countRevisions();
                const outcome = await translateSoil();

                expect(outcome.text).toBeUndefined();
                await expect(manifest()).resolves.toBe(
                    BOOK.replace('    - soil.md\n', SOIL_IN_ENGLISH),
                );
                await expect(countRevisions()).resolves.toBe(before + 1);

                await apply(
                    { entry: SOIL, op: StructureOp.Rename, titles: {} },
                    { file: 'content/book/soil.md' },
                );
                await expect(manifest()).resolves.toBe(BOOK);
            });

            it('changes the heading and the translation together', async () => {
                const outcome = await apply(
                    {
                        entry: SOIL,
                        op: StructureOp.Rename,
                        title: 'خاک زنده',
                        titles: { en: 'Living soil', nl: 'Levende grond' },
                    },
                    { file: 'content/book/soil.md' },
                );

                expect(outcome.text?.file).toBe('content/book/soil.md');
                await expect(manifest()).resolves.toContain('en: Living soil');
                await expect(
                    store.read('content/book/soil.md'),
                ).resolves.toMatchObject({ text: '# خاک زنده\n' });
            });

            it('brings the translations back with a text that was taken out', async () => {
                await translateSoil();
                await apply(
                    {
                        entry: NOTE,
                        labels: { en: 'Note' },
                        op: StructureOp.Rename,
                        titles: { nl: 'Methode' },
                    },
                    { file: 'content/book/note.md' },
                );
                const complete = await manifest();
                await apply(
                    { entry: NOTE, op: StructureOp.Remove },
                    { file: 'content/book/note.md' },
                );
                await apply(
                    { entry: SOIL, op: StructureOp.Remove },
                    { file: 'content/book/soil.md' },
                );
                await expect(manifest()).resolves.not.toContain('titles');

                await apply(
                    {
                        entry: {
                            file: 'content/book/soil.md',
                            kind: EntryKind.Chapter,
                        },
                        op: StructureOp.PutBack,
                        placement: {
                            position: PlacementPosition.Before,
                            target: SOIL,
                        },
                    },
                    { title: 'آب' },
                );
                await apply(
                    {
                        entry: {
                            file: 'content/book/note.md',
                            kind: EntryKind.Note,
                            label: 'یادداشت',
                        },
                        op: StructureOp.PutBack,
                        placement: END,
                    },
                    {},
                );

                await expect(manifest()).resolves.toBe(complete);
            });

            it('leaves the translated label behind when a note gets another one', async () => {
                await apply(
                    {
                        entry: NOTE,
                        labels: { en: 'Note' },
                        op: StructureOp.Rename,
                    },
                    { file: 'content/book/note.md' },
                );
                await apply(
                    { entry: NOTE, op: StructureOp.Remove },
                    { file: 'content/book/note.md' },
                );
                await apply(
                    {
                        entry: {
                            file: 'content/book/note.md',
                            kind: EntryKind.Note,
                            label: 'پیوست',
                        },
                        op: StructureOp.PutBack,
                        placement: END,
                    },
                    {},
                );

                await expect(manifest()).resolves.toContain(
                    '    - note: پیوست\n      file: note.md\n',
                );
            });

            it('keeps the translations when a planned chapter is written', async () => {
                await apply(
                    {
                        entry: WATER,
                        op: StructureOp.Rename,
                        titles: { en: 'Water' },
                    },
                    { title: 'آب' },
                );

                saved(
                    await editor.startWriting(
                        WATER,
                        {
                            expect: { title: 'آب' },
                            manifestSha: sha256Of(await manifest()),
                        },
                        AUTHOR,
                    ),
                );

                await expect(manifest()).resolves.toContain(
                    '    - file: chapters/ab.md\n      titles:\n          en: Water\n',
                );
            });

            it('starts a chapter and a book with their translations', async () => {
                const inserted = await apply(
                    {
                        entry: {
                            kind: EntryKind.Chapter,
                            title: 'نور',
                            titles: { nl: 'Licht' },
                            write: true,
                        },
                        op: StructureOp.Insert,
                        placement: END,
                    },
                    {},
                );
                expect(inserted.file).toBe('content/book/chapters/nur.md');
                await expect(manifest()).resolves.toContain(
                    '    - file: chapters/nur.md\n      titles:\n          nl: Licht\n',
                );

                await emptyTables(database.queries);
                saved(
                    await editor.startBook(
                        {
                            chapter: 'خاک',
                            chapterTitles: { en: 'Soil' },
                            title: 'باغ',
                            titles: { en: 'Garden' },
                        },
                        AUTHOR,
                    ),
                );
                await expect(manifest()).resolves.toContain(
                    'titles:\n    en: Garden\nfirstChapter: 0\n',
                );
            });

            it('opens, compares and restores an order from before the translations', async () => {
                await translateSoil();
                const history = new BookHistory(database.queries);
                const [, original] = await history.versions(MANIFEST_FILE);
                const revision = original?.revision ?? '';

                await expect(
                    history.diff(MANIFEST_FILE, revision, null),
                ).resolves.toMatchObject({
                    after: BOOK.replace('    - soil.md\n', SOIL_IN_ENGLISH),
                    before: BOOK,
                });
                await history.restore({
                    author: AUTHOR,
                    expectedSha: sha256Of(await manifest()),
                    file: MANIFEST_FILE,
                    revision,
                });
                await expect(manifest()).resolves.toBe(BOOK);
            });
        });

        describe('TranslationImporter', () => {
            const LIST = `خاک: { en: Soil, nl: Grond }
یادداشت: { en: Note, nl: Notitie }
باد: { en: Wind }
`;
            const run = async (canWrite: boolean) => {
                const file = path.join(folder, 'titles.yml');
                await writeFile(file, LIST);
                return new TranslationImporter(database.queries).run({
                    canWrite,
                    file,
                });
            };

            it('writes nothing until it is told to', async () => {
                const before = await countRevisions();

                await expect(run(false)).resolves.toMatchObject({
                    filled: ['خاک', 'یادداشت'],
                    isWritten: false,
                    unused: ['باد'],
                });
                await expect(manifest()).resolves.toBe(BOOK);
                await expect(countRevisions()).resolves.toBe(before);
            });

            it('fills in what is missing in one revision, and nothing the second time', async () => {
                await apply(
                    {
                        entry: SOIL,
                        op: StructureOp.Rename,
                        titles: { en: 'My soil' },
                    },
                    { file: 'content/book/soil.md' },
                );
                const before = await countRevisions();

                await expect(run(true)).resolves.toMatchObject({
                    isWritten: true,
                });
                const text = await manifest();
                expect(text).toContain('en: My soil\n          nl: Grond\n');
                expect(text).toContain('en: Note\n');
                await expect(countRevisions()).resolves.toBe(before + 1);

                await expect(run(true)).resolves.toMatchObject({
                    filled: [],
                    isWritten: false,
                    kept: ['خاک', 'یادداشت'],
                });
                await expect(manifest()).resolves.toBe(text);
                await expect(countRevisions()).resolves.toBe(before + 1);
            });

            it('says so when there is no book, or the file is not a list of titles', async () => {
                const file = path.join(folder, 'wrong.yml');
                await writeFile(file, 'خاک: Soil');
                const importer = new TranslationImporter(database.queries);

                await expect(
                    importer.run({ canWrite: true, file }),
                ).rejects.toThrow('is not a list of titles');
                await emptyTables(database.queries);
                await expect(run(true)).rejects.toThrow(
                    'The database has no book yet.',
                );
            });
        });
    },
);
