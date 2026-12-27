import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { asc, eq, sql } from 'drizzle-orm';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { DATABASE_TIMEOUT_MS, emptyTables } from '~tests/stubs/siteDatabase';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';
import {
    FINLAND_BODY,
    researchFixture,
    writeResearchArchive,
} from '~tests/unit/lib/book/research/researchFixtures';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { FileChange } from '~/lib/book/corpus/researchArchive';
import type { ResearchRecord } from '~/lib/book/research/researchRecord';
import type { ResearchSearchRequest } from '~/lib/book/research/researchSearch';
import { RevisionKind } from '~/lib/book/revisionKind';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { sha256Of } from '~/server/book/atomicFiles';
import { BookHistory } from '~/server/book/BookHistory';
import { ContentImporter } from '~/server/book/ContentImporter';
import { ContentStore } from '~/server/book/ContentStore';
import { ResearchArchive } from '~/server/book/ResearchArchive';
import { ResearchLibrary } from '~/server/book/ResearchLibrary';
import { ResearchTexts } from '~/server/book/ResearchTexts';
import { bookFiles, researchDocuments } from '~/server/db/schema';

const BYTE_ORDER_MARK = '\u{FEFF}';
const MANIFEST_FILE = 'content/book/book.yml';
const SOIL_FILE = 'content/book/soil.md';
const MANIFEST = 'title: باغ\ncontents:\n    - soil.md\n';
const SOIL = '# خاک\n';
const SAVED = { author: 'باغبان', kind: RevisionKind.Saved };

const root = await mkdtemp(path.join(tmpdir(), 'imported-content-'));
const isDockerReady = await ThrowawayPostgres.isAvailable();

async function folderWith(files: Record<string, string>): Promise<string> {
    const folder = await mkdtemp(path.join(root, 'content-'));
    await Promise.all(
        Object.entries(files).map(async ([name, text]) => {
            const file = path.join(folder, name);
            await mkdir(path.dirname(file), { recursive: true });
            await writeFile(file, text);
        }),
    );
    return folder;
}

function record(id: string, text = id): ResearchRecord {
    return {
        id,
        kind: DocumentKind.Country,
        parts: [{ end: 2, start: 1, title: 'درآمد' }],
        text,
        title: id,
        words: 1,
    };
}

function search(query: string): ResearchSearchRequest {
    return { limit: 100, mode: MatchMode.Substring, query };
}

describe.skipIf(!isDockerReady)(
    'imported content in Postgres (needs Docker)',
    () => {
        let database: SampleDatabase;
        let store: ContentStore;
        let importer: ContentImporter;
        let archive: ResearchArchive;
        let library: ResearchLibrary;

        beforeAll(async () => {
            database = await startEmptyDatabase();
            store = new ContentStore(database.queries);
            importer = new ContentImporter(database.queries);
            archive = new ResearchArchive(database.queries);
        }, DATABASE_TIMEOUT_MS);

        beforeEach(async () => {
            await emptyTables(database.queries);
            library = new ResearchLibrary(database.queries);
        });

        afterAll(async () => {
            await Promise.all([
                database.stop(),
                rm(root, { force: true, recursive: true }),
            ]);
        }, DATABASE_TIMEOUT_MS);

        const run = (folder: string, options: Record<string, boolean> = {}) =>
            importer.run({
                canOverwrite: false,
                folder,
                isDryRun: false,
                ...options,
            });
        const importRecords = async (
            records: readonly ResearchRecord[],
        ): Promise<void> => {
            await archive.replaceWith(records, await archive.plan(records));
        };
        const importArchive = async (): Promise<void> => {
            const folder = await mkdtemp(path.join(root, 'archive-'));
            await writeResearchArchive(path.join(folder, 'research'));
            await run(folder);
        };
        const storedDocuments = () =>
            database.queries
                .select({
                    id: researchDocuments.id,
                    importedAt: researchDocuments.importedAt,
                    text: researchDocuments.text,
                })
                .from(researchDocuments)
                .orderBy(asc(researchDocuments.position));

        const matches = async (query: string) => {
            const result = await library.search(search(query));
            return result?.documents.map(({ id, matchCount }) => [
                id,
                matchCount,
            ]);
        };

        describe('ContentImporter', () => {
            it('loads the texts exactly, with the time each file was last changed', async () => {
                const text = `${BYTE_ORDER_MARK}# خاک\r\n`;
                const folder = await folderWith({
                    'book/book.yml': MANIFEST,
                    'book/notes.txt': 'not a chapter',
                    'book/soil.md': text,
                });
                const changedAt = new Date('2026-01-02T03:04:05.000Z');
                await utimes(
                    path.join(folder, 'book', 'soil.md'),
                    changedAt,
                    changedAt,
                );

                const { book, research } = await run(folder);

                expect(research).toBeNull();
                expect(book).toMatchObject({ files: 2, removed: [] });
                expect(new Set(book?.changed)).toEqual(
                    new Set([MANIFEST_FILE, SOIL_FILE]),
                );
                await expect(store.read(SOIL_FILE)).resolves.toMatchObject({
                    text,
                });
                const [row] = await database.queries
                    .select({ updatedAt: bookFiles.updatedAt })
                    .from(bookFiles)
                    .where(eq(bookFiles.path, SOIL_FILE));
                expect(row?.updatedAt).toEqual(changedAt);
                await expect(store.list()).resolves.toEqual([
                    MANIFEST_FILE,
                    SOIL_FILE,
                ]);
            });

            it('only tells what it would do on a dry run', async () => {
                const folder = await folderWith({
                    'book/book.yml': MANIFEST,
                    'book/soil.md': SOIL,
                });

                await expect(
                    run(folder, { isDryRun: true }),
                ).resolves.toMatchObject({ book: { files: 2 } });
                await expect(store.isEmpty()).resolves.toBe(true);
            });

            it('replaces and removes texts of a loaded book only when it is told to, and keeps them in the history', async () => {
                await run(
                    await folderWith({
                        'book/book.yml': MANIFEST,
                        'book/old.md': '# کهنه\n',
                        'book/soil.md': SOIL,
                    }),
                );
                await store.write(
                    SOIL_FILE,
                    '# نوشته تازه\n',
                    sha256Of(SOIL),
                    SAVED,
                );
                const folder = await folderWith({
                    'book/book.yml': MANIFEST,
                    'book/soil.md': SOIL,
                });

                await expect(run(folder)).rejects.toThrow(
                    /would replace or remove 2 files of it.*--yes/su,
                );
                await expect(store.read(SOIL_FILE)).resolves.toMatchObject({
                    text: '# نوشته تازه\n',
                });

                await expect(
                    run(folder, { canOverwrite: true }),
                ).resolves.toMatchObject({
                    book: {
                        changed: [SOIL_FILE],
                        removed: ['content/book/old.md'],
                    },
                });
                await expect(store.list()).resolves.toEqual([
                    MANIFEST_FILE,
                    SOIL_FILE,
                ]);
                const history = new BookHistory(database.queries);
                const versions = await history.versions(SOIL_FILE);
                expect(versions.map(({ kind }) => kind)).toEqual([
                    RevisionKind.Imported,
                    RevisionKind.Saved,
                    RevisionKind.Imported,
                ]);
            });

            it('refuses to replace a text that was saved while it was reading the folder', async () => {
                const folder = await folderWith({
                    'book/book.yml': MANIFEST,
                    'book/soil.md': SOIL,
                });
                const original = database.queries.transaction.bind(
                    database.queries,
                );
                const meanwhile = vi
                    .spyOn(database.queries, 'transaction')
                    .mockImplementationOnce(async (...work) => {
                        await store.write(
                            SOIL_FILE,
                            '# نوشته تازه\n',
                            null,
                            SAVED,
                        );
                        return original(...work);
                    });
                try {
                    await expect(run(folder)).rejects.toThrow(
                        `${SOIL_FILE} changed during the import; nothing was imported`,
                    );
                } finally {
                    meanwhile.mockRestore();
                }
                await expect(store.list()).resolves.toEqual([SOIL_FILE]);
                await expect(store.read(SOIL_FILE)).resolves.toMatchObject({
                    text: '# نوشته تازه\n',
                });
                await expect(store.read(MANIFEST_FILE)).resolves.toBeNull();
            });

            it.each([
                [{ 'notes/x.md': 'x' }, /has no book or research folder/u],
                [{ 'book/soil.md': SOIL }, /has no book\.yml/u],
                [{ 'research/rc/p16-rc02.md': 'x' }, /INDEX\.md/u],
            ])(
                'refuses the folder %j and writes nothing',
                async (files, reason) => {
                    await expect(run(await folderWith(files))).rejects.toThrow(
                        reason,
                    );
                    await expect(store.isEmpty()).resolves.toBe(true);
                    await expect(library.isImported()).resolves.toBe(false);
                },
            );

            it('refuses a file that is not UTF-8 instead of storing it damaged', async () => {
                const folder = await folderWith({ 'book/book.yml': MANIFEST });
                await writeFile(
                    path.join(folder, 'book', 'soil.md'),
                    new Uint8Array([0x23, 0x20, 0xc7, 0xe1]),
                );

                await expect(run(folder)).rejects.toThrow(
                    /soil\.md is not a UTF-8 text file/u,
                );
                await expect(store.isEmpty()).resolves.toBe(true);
            });

            it('deletes research that left the folder only when it is told to', async () => {
                await importRecords([record('countries/japan')]);
                const folder = await mkdtemp(path.join(root, 'research-'));
                await writeResearchArchive(path.join(folder, 'research'));

                await expect(run(folder)).rejects.toThrow(
                    /would delete 1 research document/u,
                );
                await run(folder, { canOverwrite: true });

                const documents = await storedDocuments();
                expect(documents.map(({ id }) => id)).toEqual([
                    'rc/p16-rc02',
                    'countries/finland',
                ]);
            });
        });

        describe('ResearchArchive', () => {
            it('writes only what changed and keeps the order of the import', async () => {
                await importRecords([
                    record('countries/japan'),
                    record('countries/taiwan'),
                    record('countries/finland'),
                ]);
                const before = await storedDocuments();
                const next = [
                    record('countries/finland', 'تازه'),
                    record('countries/estonia'),
                    record('countries/japan'),
                ];
                const plan = await archive.plan(next);

                await archive.replaceWith(next, plan);

                expect(plan).toEqual({
                    changes: [
                        {
                            change: FileChange.Create,
                            path: 'countries/estonia',
                        },
                        {
                            change: FileChange.Update,
                            path: 'countries/finland',
                        },
                        { change: FileChange.Delete, path: 'countries/taiwan' },
                    ],
                    unchanged: 1,
                });
                const after = await storedDocuments();
                expect(after.map(({ id, text }) => [id, text])).toEqual([
                    ['countries/finland', 'تازه'],
                    ['countries/estonia', 'countries/estonia'],
                    ['countries/japan', 'countries/japan'],
                ]);
                expect(after.at(-1)?.importedAt).toEqual(before[0]?.importedAt);
            });

            it('replaces everything or nothing', async () => {
                await importRecords([record('countries/japan')]);
                const next = [
                    record('countries/estonia'),
                    { ...record('countries/finland'), words: NaN },
                ];

                await expect(
                    archive.replaceWith(next, await archive.plan(next)),
                ).rejects.toThrow();

                const after = await storedDocuments();
                expect(after.map(({ id }) => id)).toEqual(['countries/japan']);
            });
        });

        describe('ResearchLibrary', () => {
            it('has no index, documents or results before the first import', async () => {
                await expect(library.index()).resolves.toBeNull();
                await expect(library.isImported()).resolves.toBe(false);
                await expect(library.counts()).resolves.toEqual({
                    countries: 0,
                    documents: 0,
                });
                await expect(
                    library.document('countries/finland'),
                ).resolves.toBeNull();
                await expect(
                    library.search(search('آموزش')),
                ).resolves.toBeNull();
            });

            it('lists the archive by kind and gives one document by its id', async () => {
                await importArchive();

                await expect(library.counts()).resolves.toEqual({
                    countries: 1,
                    documents: 2,
                });
                const index = await library.index();
                expect(
                    index?.kinds.map((group) => [
                        group.kind,
                        group.documents.map(({ id }) => id),
                    ]),
                ).toEqual([
                    [DocumentKind.Rc, ['rc/p16-rc02']],
                    [DocumentKind.Country, ['countries/finland']],
                ]);
                await expect(
                    library.document('countries/finland'),
                ).resolves.toEqual({
                    body: FINLAND_BODY,
                    bodyStartLine: 9,
                    id: 'countries/finland',
                    kind: DocumentKind.Country,
                    source: 'فنلاند.docx',
                    title: 'فنلاند',
                });
                for (const id of [
                    '../secret',
                    'countries/missing',
                    'INDEX',
                    "'",
                ]) {
                    await expect(library.document(id)).resolves.toBeNull();
                    await expect(library.title(id)).resolves.toBeNull();
                }
            });

            it('searches every document and sees a new import at once', async () => {
                await importArchive();
                await expect(matches('آموزش')).resolves.toEqual([
                    ['countries/finland', 4],
                    ['rc/p16-rc02', 2],
                ]);

                const { id, text } = researchFixture('ژاپن.docx', 'گلدان\n');
                await importRecords([record(id, text)]);

                await expect(matches('آموزش')).resolves.toEqual([]);
                await expect(matches('گلدان')).resolves.toEqual([[id, 1]]);
            });

            it('gives a partial result when the time runs out, and stops for a request that ended', async () => {
                await importArchive();

                await expect(
                    library.search(search('آموزش'), { budgetMs: -1 }),
                ).resolves.toMatchObject({ documents: [], isComplete: false });
                const visit = new AbortController();
                let time = 0;
                const clock = vi
                    .spyOn(performance, 'now')
                    .mockImplementation(() => {
                        time += 30;
                        if (time > 90) visit.abort();
                        return time;
                    });
                await expect(
                    library.search(search('آموزش'), {
                        budgetMs: 100_000,
                        signal: visit.signal,
                    }),
                ).rejects.toMatchObject({ name: 'AbortError' });
                clock.mockRestore();
                const signal = AbortSignal.abort();
                const stopped = await Promise.allSettled([
                    library.search(search('آموزش'), { signal }),
                    library.index(signal),
                    library.document('countries/finland', signal),
                ]);
                expect(stopped).toMatchObject(
                    Array.from({ length: 3 }, () => ({
                        reason: { name: 'AbortError' },
                        status: 'rejected',
                    })),
                );
            });
        });

        describe('ResearchTexts', () => {
            it('reads the archive once until it changes', async () => {
                await importArchive();
                const texts = new ResearchTexts(database.queries);

                const first = await texts.load();
                await expect(texts.load()).resolves.toBe(first);
                await database.queries.execute(
                    sql`delete from ${researchDocuments} where id = 'rc/p16-rc02'`,
                );

                await expect(texts.load()).resolves.toHaveLength(1);
            });
        });
    },
);
