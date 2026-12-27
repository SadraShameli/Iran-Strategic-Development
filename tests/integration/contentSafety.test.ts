import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { sql } from 'drizzle-orm';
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

import { RevisionKind } from '~/lib/book/revisionKind';
import { BookHistory } from '~/server/book/BookHistory';
import { ContentImporter } from '~/server/book/ContentImporter';
import { ContentStore, SaveStatus } from '~/server/book/ContentStore';
import { researchDocuments } from '~/server/db/schema';

const SOIL = 'content/book/soil.md';
const WATER = 'content/book/water.md';
const AUTHOR = { author: 'gardener', kind: RevisionKind.Saved };
const MANIFEST = 'title: باغ\ncontents:\n    - soil.md\n';
const BOOK = { 'book/book.yml': MANIFEST, 'book/soil.md': '# خاک\n' };

function research(text: string): Record<string, string> {
    return {
        'research/INDEX.md':
            '# Research archive\n\n## Topic studies (1)\n\n### «زنبور»\n\n`topics/bees.md` · 2 words\n\n- lines 1–1: زنبور\n',
        'research/topics/bees.md': text,
    };
}

describe.skipIf(!(await ThrowawayPostgres.isAvailable()))(
    'texts that must not get lost (needs Docker)',
    () => {
        let database: SampleDatabase;
        let store: ContentStore;
        let root: string;

        beforeAll(async () => {
            root = await mkdtemp(path.join(tmpdir(), 'content-safety-'));
            database = await startEmptyDatabase();
            store = new ContentStore(database.queries);
        }, DATABASE_TIMEOUT_MS);

        beforeEach(() => emptyTables(database.queries));

        afterAll(async () => {
            await Promise.all([
                database.stop(),
                rm(root, { force: true, recursive: true }),
            ]);
        }, DATABASE_TIMEOUT_MS);

        const run = async (
            files: Readonly<Record<string, string>>,
            canOverwrite = false,
        ) => {
            const folder = await mkdtemp(path.join(root, 'folder-'));
            for (const [name, text] of Object.entries(files)) {
                const target = path.join(folder, name);
                await mkdir(path.dirname(target), { recursive: true });
                await writeFile(target, text);
            }
            return new ContentImporter(database.queries).run({
                canOverwrite,
                folder,
                isDryRun: false,
            });
        };

        const whileImporting = async (
            work: () => Promise<unknown>,
            start: () => Promise<unknown>,
        ) => {
            const original = database.queries.transaction.bind(
                database.queries,
            );
            const spy = vi
                .spyOn(database.queries, 'transaction')
                .mockImplementationOnce(async (...rest) => {
                    await work();
                    return original(...rest);
                });
            try {
                await start();
            } finally {
                spy.mockRestore();
            }
        };

        const researchTexts = () =>
            database.queries
                .select({ text: researchDocuments.text })
                .from(researchDocuments);

        const textOf = async (file: string) => {
            const found = await store.read(file);
            return found?.text;
        };

        it('keeps a text saved during an import with --yes, also one the import would remove', async () => {
            await run({ ...BOOK, 'book/water.md': '# آب\n' });
            const newer = '# آب باران\n';
            const water = await store.read(WATER);

            await expect(
                whileImporting(
                    () =>
                        store.write(
                            WATER,
                            newer,
                            water?.sha256 ?? null,
                            AUTHOR,
                        ),
                    () => run({ ...BOOK, 'book/soil.md': '# کود\n' }, true),
                ),
            ).rejects.toThrow(`${WATER} changed during the import`);

            await expect(textOf(WATER)).resolves.toBe(newer);
            await expect(textOf(SOIL)).resolves.toBe('# خاک\n');
        });

        it('asks before it replaces research, which has no history', async () => {
            await run({ ...BOOK, ...research('زنبور عسل') });

            await expect(
                run({ ...BOOK, ...research('زنبور قدیمی') }),
            ).rejects.toThrow('would replace 1 research document');
            await expect(researchTexts()).resolves.toEqual([
                { text: 'زنبور عسل' },
            ]);

            await run({ ...BOOK, ...research('زنبور قدیمی') }, true);
            await expect(researchTexts()).resolves.toEqual([
                { text: 'زنبور قدیمی' },
            ]);
        });

        it('imports the book and the research together or not at all', async () => {
            await expect(
                whileImporting(
                    () =>
                        database.queries.execute(
                            sql`alter table ${researchDocuments} add constraint no_bees check (id <> 'topics/bees')`,
                        ),
                    () => run({ ...BOOK, ...research('زنبور') }),
                ),
            ).rejects.toThrow();
            await database.queries.execute(
                sql`alter table ${researchDocuments} drop constraint no_bees`,
            );

            await expect(store.isEmpty()).resolves.toBe(true);
        });

        it('takes the same text again after a lost answer, and still refuses another one', async () => {
            await store.write(SOIL, '# خاک\n', null, AUTHOR);
            const old = await store.read(SOIL);
            const sha = old?.sha256 ?? null;
            await store.write(SOIL, '# کود\n', sha, AUTHOR);

            await expect(
                store.write(SOIL, '# کود\n', sha, AUTHOR),
            ).resolves.toMatchObject({ status: SaveStatus.Saved });
            await expect(
                store.write(SOIL, '# شن\n', sha, AUTHOR),
            ).resolves.toMatchObject({ status: SaveStatus.Conflict });
            const history = new BookHistory(database.queries);
            await expect(history.versions(SOIL)).resolves.toHaveLength(2);
        });

        it('lists the files that were removed, whose history is still there', async () => {
            await run({ ...BOOK, 'book/water.md': '# آب\n' });
            await run(BOOK, true);
            const history = new BookHistory(database.queries);

            await expect(history.removedFiles()).resolves.toEqual([WATER]);
            await expect(history.versions(WATER)).resolves.toHaveLength(2);
        });
    },
);
