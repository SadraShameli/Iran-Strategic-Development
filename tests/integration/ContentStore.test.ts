import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
    type SampleDatabase,
    type SampleQueries,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import {
    DATABASE_TIMEOUT_MS,
    emptyTables,
    whileSomeoneElse,
} from '~tests/stubs/siteDatabase';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { compareText } from '~/lib/book/compareText';
import { RevisionKind } from '~/lib/book/revisionKind';
import { sha256Of } from '~/server/book/atomicFiles';
import { BookHistory, RestoreStatus } from '~/server/book/BookHistory';
import {
    type Change,
    ContentPathError,
    ContentStore,
    SaveStatus,
} from '~/server/book/ContentStore';
import * as schema from '~/server/db/schema';
import { bookFiles, bookRevisions } from '~/server/db/schema';

const BYTE_ORDER_MARK = '\u{FEFF}';
const FILE = 'content/book/part-1/soil.md';
const MANIFEST = 'content/book/book.yml';
const FIRST = '# خاک\n\nنسخه نخست.\n';
const SECOND = '# خاک\n\nنسخه دوم.\n';
const SAVED: Change = { author: 'باغبان', kind: RevisionKind.Saved };
const CREATED: Change = { author: 'باغبان', kind: RevisionKind.Created };
const FORBIDDEN = [
    'content/secret.md',
    'content/book/../secret.md',
    'content/book/notes.txt',
    'content/book/part-1/book.yml',
    '/content/book/one.md',
];

const isDockerReady = await ThrowawayPostgres.isAvailable();

describe.skipIf(!isDockerReady)(
    'the texts of the book in Postgres (needs Docker)',
    () => {
        let database: SampleDatabase;
        let store: ContentStore;
        let history: BookHistory;

        beforeAll(async () => {
            database = await startEmptyDatabase();
            store = new ContentStore(database.queries);
            history = new BookHistory(database.queries);
        }, DATABASE_TIMEOUT_MS);

        beforeEach(async () => {
            await emptyTables(database.queries);
            await store.write(MANIFEST, 'title: باغ\n', null, CREATED);
            await store.write(FILE, FIRST, null, CREATED);
        });

        afterAll(async () => {
            await database.stop();
        }, DATABASE_TIMEOUT_MS);

        const revisions = (file: string) =>
            database.queries
                .select()
                .from(bookRevisions)
                .where(eq(bookRevisions.path, file))
                .orderBy(bookRevisions.createdAt);

        const newestRevision = async (file: string): Promise<string> => {
            const [newest] = await history.versions(file);
            return newest?.revision ?? '';
        };

        describe('ContentStore', () => {
            it('lists book.yml first and then every chapter file', async () => {
                await store.write('content/book/a.md', '# آ\n', null, CREATED);

                await expect(store.list()).resolves.toEqual([
                    MANIFEST,
                    'content/book/a.md',
                    FILE,
                ]);
                await expect(store.isEmpty()).resolves.toBe(false);
            });

            it('is empty before the first import', async () => {
                await emptyTables(database.queries);

                await expect(store.isEmpty()).resolves.toBe(true);
                const manuscript = await store.manuscript();
                expect(manuscript.isEmpty).toBe(true);
            });

            it('gives the order of the book and only the title line of each text', async () => {
                const order =
                    'title: باغ\ncontents:\n    - part-1/soil.md\n    - untitled.md\n';
                await store.write(
                    MANIFEST,
                    order,
                    sha256Of('title: باغ\n'),
                    SAVED,
                );
                await store.write(
                    FILE,
                    'پیش از عنوان\n\n#\t خاک برگ \n\n## بخش\n# دوم\n',
                    sha256Of(FIRST),
                    SAVED,
                );
                await store.write(
                    'content/book/untitled.md',
                    '## فقط بخش\n#بی‌فاصله\n',
                    null,
                    CREATED,
                );

                const titles = await store.titles();

                const { manifest } = titles.readManifest();
                expect(
                    manifest && [...titles.chapterSources(manifest)],
                ).toEqual([
                    ['part-1/soil.md', '#\t خاک برگ '],
                    ['untitled.md', ''],
                ]);
            });

            it('reads a file with the sha256 of its text, exactly as it was saved', async () => {
                const text = `${BYTE_ORDER_MARK}# خاک\r\n\tبدون خط پایانی 🌱`;
                await store.write(FILE, text, sha256Of(FIRST), SAVED);

                await expect(store.read(FILE)).resolves.toEqual({
                    file: FILE,
                    sha256: sha256Of(text),
                    text,
                });
                await expect(
                    store.read('content/book/none.md'),
                ).resolves.toBeNull();
            });

            it.each(FORBIDDEN)('never touches %s', async (file) => {
                await expect(store.read(file)).rejects.toBeInstanceOf(
                    ContentPathError,
                );
                await expect(store.lock(file)).rejects.toBeInstanceOf(
                    ContentPathError,
                );
                await expect(
                    store.write(file, 'x', null, SAVED),
                ).rejects.toBeInstanceOf(ContentPathError);
                await expect(
                    store.discard(file, sha256Of('x'), 'باغبان'),
                ).rejects.toBeInstanceOf(ContentPathError);
                await expect(history.versions(file)).rejects.toBeInstanceOf(
                    ContentPathError,
                );
            });

            it('saves over the text it was based on, and records who did', async () => {
                await expect(
                    store.write(FILE, SECOND, sha256Of(FIRST), SAVED),
                ).resolves.toEqual({
                    file: FILE,
                    sha256: sha256Of(SECOND),
                    status: SaveStatus.Saved,
                });

                await expect(revisions(FILE)).resolves.toMatchObject([
                    { kind: RevisionKind.Created, text: FIRST },
                    {
                        author: 'باغبان',
                        kind: RevisionKind.Saved,
                        sha256: sha256Of(SECOND),
                        text: SECOND,
                    },
                ]);
                const [row] = await database.queries
                    .select({ updatedBy: bookFiles.updatedBy })
                    .from(bookFiles)
                    .where(eq(bookFiles.path, FILE));
                expect(row?.updatedBy).toBe('باغبان');
            });

            it('answers a stale save with the current text and writes nothing', async () => {
                await store.write(FILE, SECOND, sha256Of(FIRST), SAVED);

                await expect(
                    store.write(FILE, '# دیگر\n', sha256Of(FIRST), SAVED),
                ).resolves.toEqual({
                    current: { sha256: sha256Of(SECOND), text: SECOND },
                    file: FILE,
                    status: SaveStatus.Conflict,
                });
                await expect(
                    store.write(
                        'content/book/none.md',
                        'x',
                        sha256Of('y'),
                        SAVED,
                    ),
                ).resolves.toMatchObject({
                    current: null,
                    status: SaveStatus.Conflict,
                });
                await expect(revisions(FILE)).resolves.toHaveLength(2);
            });

            it('adds no version when nothing changed', async () => {
                await expect(
                    store.write(FILE, FIRST, sha256Of(FIRST), SAVED),
                ).resolves.toMatchObject({ status: SaveStatus.Saved });
                await expect(revisions(FILE)).resolves.toHaveLength(1);
            });

            it('keeps the time a text was made when it is told', async () => {
                const madeAt = new Date('2026-01-02T03:04:05.000Z');
                await store.write(FILE, SECOND, sha256Of(FIRST), {
                    ...SAVED,
                    madeAt,
                });

                const [row] = await database.queries
                    .select({ updatedAt: bookFiles.updatedAt })
                    .from(bookFiles)
                    .where(eq(bookFiles.path, FILE));
                expect(row?.updatedAt).toEqual(madeAt);
            });

            it('discards a file only when nobody changed it, and keeps its history', async () => {
                await expect(
                    store.discard(FILE, sha256Of(SECOND), 'باغبان'),
                ).resolves.toBe(false);
                await expect(revisions(FILE)).resolves.toHaveLength(1);

                await expect(
                    store.discard(FILE, sha256Of(FIRST), 'باغبان'),
                ).resolves.toBe(true);
                await expect(store.read(FILE)).resolves.toBeNull();
                await expect(revisions(FILE)).resolves.toMatchObject([
                    { text: FIRST },
                    { kind: RevisionKind.Removed, sha256: null, text: null },
                ]);
            });

            it('writes the text and its version together or not at all', async () => {
                await database.queries.execute(
                    sql`alter table ${bookRevisions} add constraint refuse_second check (text not like '%دوم%')`,
                );
                try {
                    await expect(
                        store.write(FILE, SECOND, sha256Of(FIRST), SAVED),
                    ).rejects.toThrow();
                } finally {
                    await database.queries.execute(
                        sql`alter table ${bookRevisions} drop constraint refuse_second`,
                    );
                }

                await expect(store.read(FILE)).resolves.toMatchObject({
                    text: FIRST,
                });
            });
        });

        describe('ContentStore and two people at once', () => {
            it('lets one of two saves of the same text win and shows the other what won', async () => {
                const texts = ['# الف\n', '# ب\n'];

                const results = await Promise.all(
                    texts.map((text) =>
                        store.write(FILE, text, sha256Of(FIRST), SAVED),
                    ),
                );

                const current = await store.read(FILE);
                expect(
                    results.map(({ status }) => status).toSorted(compareText),
                ).toEqual([SaveStatus.Conflict, SaveStatus.Saved]);
                expect(
                    results.find(
                        ({ status }) => status === SaveStatus.Conflict,
                    ),
                ).toMatchObject({ current: { text: current?.text } });
                await expect(revisions(FILE)).resolves.toHaveLength(2);
            });

            it('makes a save wait for a change that is being made and then refuses it', async () => {
                await expect(
                    whileSomeoneElse(
                        database.queries,
                        (theirs) =>
                            theirs
                                .update(bookFiles)
                                .set({ sha256: sha256Of(SECOND), text: SECOND })
                                .where(eq(bookFiles.path, FILE)),
                        () =>
                            store.write(
                                FILE,
                                '# دیر\n',
                                sha256Of(FIRST),
                                SAVED,
                            ),
                    ),
                ).resolves.toMatchObject({
                    current: { text: SECOND },
                    status: SaveStatus.Conflict,
                });
            });

            it('keeps the first of two new files with one name', async () => {
                const path = 'content/book/new.md';
                const first = { sha256: sha256Of(FIRST), text: FIRST };

                await expect(
                    whileSomeoneElse(
                        database.queries,
                        (theirs) =>
                            theirs.insert(bookFiles).values({ ...first, path }),
                        () => store.write(path, SECOND, null, CREATED),
                    ),
                ).resolves.toEqual({
                    current: first,
                    file: path,
                    status: SaveStatus.Conflict,
                });
                await expect(store.read(path)).resolves.toMatchObject({
                    text: FIRST,
                });
                await expect(revisions(path)).resolves.toEqual([]);
            });
        });

        describe('BookHistory', () => {
            beforeEach(async () => {
                await store.write(FILE, SECOND, sha256Of(FIRST), {
                    author: 'همسایه',
                    kind: RevisionKind.Saved,
                });
            });

            it('lists the versions of one file, newest first, without their texts', async () => {
                const versions = await history.versions(FILE);

                expect(
                    versions.map(({ author, kind, subject }) => [
                        author,
                        kind,
                        subject,
                    ]),
                ).toEqual([
                    ['همسایه', RevisionKind.Saved, 'Saved'],
                    ['باغبان', RevisionKind.Created, 'Created'],
                ]);
                expect(versions[0]?.revision).toMatch(/^[\da-f]{32}$/u);
                expect(versions[0]).not.toHaveProperty('text');
                expect(
                    Date.parse(versions[0]?.date ?? '') >=
                        Date.parse(versions[1]?.date ?? ''),
                ).toBe(true);
                await expect(
                    history.versions('content/book/none.md'),
                ).resolves.toEqual([]);
            });

            it('says per page what each version changed', async () => {
                await store.write(
                    FILE,
                    `${SECOND}\nسه.\n`,
                    sha256Of(SECOND),
                    SAVED,
                );

                await expect(history.page(FILE)).resolves.toMatchObject({
                    hasOlder: false,
                    versions: [
                        { change: { added: 1, excerpt: 'سه.', removed: 0 } },
                        {
                            change: {
                                added: 1,
                                excerpt: 'نسخه دوم.',
                                removed: 1,
                            },
                        },
                        { change: { added: 2, excerpt: 'خاک', removed: 0 } },
                    ],
                });
            });

            it('hands out a long history in pages', async () => {
                let text = SECOND;
                for (let save = 0; save < 33; save += 1) {
                    const next = `${text}${String(save)}\n`;
                    await store.write(FILE, next, sha256Of(text), SAVED);
                    text = next;
                }

                const first = await history.page(FILE);
                const second = await history.page(
                    FILE,
                    first.versions.at(-1)?.revision,
                );

                expect([first.versions.length, first.hasOlder]).toEqual([
                    30,
                    true,
                ]);
                expect([second.versions.length, second.hasOlder]).toEqual([
                    5,
                    false,
                ]);
                expect(first.versions.at(-1)?.change).toMatchObject({
                    added: 1,
                });
            });

            it('has nothing older than a version it does not know', async () => {
                await expect(
                    history.page(FILE, 'f'.repeat(32)),
                ).resolves.toEqual({
                    hasOlder: false,
                    versions: [],
                });
            });

            it('names loose and removed texts by their last heading', async () => {
                const bare = 'content/book/bare.md';
                await store.write(bare, 'بی عنوان.\n', null, CREATED);

                await expect(
                    history.looseTexts([MANIFEST, bare, FILE], []),
                ).resolves.toEqual({
                    looseNotes: {},
                    titles: { [FILE]: 'خاک' },
                });

                await store.discard(FILE, sha256Of(SECOND), 'باغبان');
                await expect(
                    history.looseTexts([MANIFEST, bare], [FILE]),
                ).resolves.toEqual({
                    looseNotes: {},
                    titles: { [FILE]: 'خاک' },
                });
            });

            it('remembers the name of a note whose file name is part of another one', async () => {
                const note = 'content/book/notes/soil.md';
                const listed =
                    'title: باغ\ncontents:\n    - note: یادداشت خاک\n      file: notes/soil.md\n';
                const other =
                    'title: باغ\ncontents:\n    - old-notes/soil.md\n';
                await store.write(note, '# خاک کهنه\n', null, CREATED);
                await store.write(
                    MANIFEST,
                    listed,
                    sha256Of('title: باغ\n'),
                    SAVED,
                );
                await store.write(MANIFEST, other, sha256Of(listed), SAVED);

                await expect(history.looseTexts([note], [])).resolves.toEqual({
                    looseNotes: { [note]: 'یادداشت خاک' },
                    titles: { [note]: 'خاک کهنه' },
                });
            });

            it('asks for the names of all loose notes at once', async () => {
                const notes = ['soil', 'water', 'old-soil'].map(
                    (name) => `content/book/notes/${name}.md`,
                );
                const label = (note: string) => `یادداشت ${note}`;
                let order = 'title: باغ\n';
                for (const note of notes) {
                    const next = `title: باغ\ncontents:\n    - note: ${label(note)}\n      file: ${note.slice('content/book/'.length)}\n`;
                    await store.write(note, 'بی عنوان.\n', null, CREATED);
                    await store.write(MANIFEST, next, sha256Of(order), SAVED);
                    order = next;
                }
                await store.write(
                    MANIFEST,
                    'title: باغ\n',
                    sha256Of(order),
                    SAVED,
                );
                const watched = watchQueries(database.url);

                const all = await watched.countOf((queries) =>
                    new BookHistory(queries).looseTexts(notes, []),
                );
                const one = await watched.countOf((queries) =>
                    new BookHistory(queries).looseTexts(notes.slice(0, 1), []),
                );
                await watched.stop();

                expect(all.answer.looseNotes).toEqual(
                    Object.fromEntries(
                        notes.map((note) => [note, label(note)]),
                    ),
                );
                expect(all.count).toBe(one.count);
            });

            it('compares a version with another one or with the current text', async () => {
                const [second, first] = await history.versions(FILE);
                const [from = '', to = ''] = [
                    first?.revision,
                    second?.revision,
                ];
                await store.write(FILE, '# اکنون\n', sha256Of(SECOND), SAVED);

                await expect(history.diff(FILE, from, to)).resolves.toEqual({
                    after: SECOND,
                    before: FIRST,
                    file: FILE,
                    from,
                    to,
                });
                await expect(
                    history.diff(FILE, from, null),
                ).resolves.toMatchObject({
                    after: '# اکنون\n',
                    before: FIRST,
                    to: null,
                });
            });

            it('never shows the version of another file', async () => {
                const other = await newestRevision(MANIFEST);

                await expect(
                    history.diff(FILE, other, other),
                ).resolves.toMatchObject({ after: null, before: null });
                await expect(
                    history.restore({
                        author: 'باغبان',
                        expectedSha: sha256Of(SECOND),
                        file: FILE,
                        revision: other,
                    }),
                ).resolves.toEqual({ status: RestoreStatus.Missing });
            });

            it('restores an old version as a new one, never over a text the page did not show', async () => {
                const versions = await history.versions(FILE);
                const request = {
                    author: 'باغبان',
                    expectedSha: sha256Of('کهنه'),
                    file: FILE,
                    revision: versions[1]?.revision ?? '',
                };

                await expect(history.restore(request)).resolves.toMatchObject({
                    current: { text: SECOND },
                    status: SaveStatus.Conflict,
                });
                await expect(
                    history.restore({
                        ...request,
                        expectedSha: sha256Of(SECOND),
                    }),
                ).resolves.toMatchObject({ status: SaveStatus.Saved });

                await expect(store.read(FILE)).resolves.toMatchObject({
                    text: FIRST,
                });
                const after = await history.versions(FILE);
                expect(after.map(({ kind }) => kind)).toEqual([
                    RevisionKind.Restored,
                    RevisionKind.Saved,
                    RevisionKind.Created,
                ]);
            });

            it('lists the files that were removed and not brought back', async () => {
                await expect(history.removedFiles()).resolves.toEqual([]);
                await store.discard(FILE, sha256Of(SECOND), 'باغبان');
                await expect(history.removedFiles()).resolves.toEqual([FILE]);

                await store.write(FILE, FIRST, null, CREATED);

                await expect(history.removedFiles()).resolves.toEqual([]);
            });

            it('brings back a file that was removed, but has no text for the removal itself', async () => {
                await store.discard(FILE, sha256Of(SECOND), 'باغبان');
                const [removed, saved] = await history.versions(FILE);
                const restore = (revision = '') =>
                    history.restore({
                        author: 'باغبان',
                        expectedSha: null,
                        file: FILE,
                        revision,
                    });

                await expect(restore(removed?.revision)).resolves.toEqual({
                    status: RestoreStatus.Missing,
                });
                await expect(restore(saved?.revision)).resolves.toMatchObject({
                    status: SaveStatus.Saved,
                });
                await expect(store.read(FILE)).resolves.toMatchObject({
                    text: SECOND,
                });
                const versions = await history.versions(FILE);
                expect(versions.map(({ kind }) => kind)).toEqual([
                    RevisionKind.Restored,
                    RevisionKind.Removed,
                    RevisionKind.Saved,
                    RevisionKind.Created,
                ]);
            });

            it('brings a removed file back once when two people ask at the same moment', async () => {
                await store.discard(FILE, sha256Of(SECOND), 'باغبان');
                const [, second, first] = await history.versions(FILE);
                const restore = (revision = '') =>
                    history.restore({
                        author: 'باغبان',
                        expectedSha: null,
                        file: FILE,
                        revision,
                    });

                const results = await Promise.all([
                    restore(second?.revision),
                    restore(first?.revision),
                ]);

                expect(
                    results.map(({ status }) => status).toSorted(compareText),
                ).toEqual([SaveStatus.Conflict, SaveStatus.Saved]);
                await expect(history.versions(FILE)).resolves.toHaveLength(4);
            });
        });
    },
);

function watchQueries(url: string) {
    const connection = postgres(url);
    let count = 0;
    const queries = drizzle(connection, {
        logger: {
            logQuery: () => {
                count += 1;
            },
        },
        schema,
    });
    return {
        countOf: async <T>(work: (watched: SampleQueries) => Promise<T>) => {
            count = 0;
            const answer = await work(queries);
            return { answer, count };
        },
        stop: () => connection.end(),
    };
}
