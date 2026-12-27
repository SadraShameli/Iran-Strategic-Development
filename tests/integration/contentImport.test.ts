import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    importContent,
    LONG_RESEARCH_IDS,
    SAMPLE_BOOK,
    type SampleDatabase,
    STALE_REFERENCE,
    startSampleDatabase,
} from '~tests/stubs/sampleBook';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { BookCheckCode } from '~/lib/book/checks/bookCheckCodes';
import { BOOK_CHECKS } from '~/lib/book/checks/bookChecks';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { layoutResearchDocument } from '~/lib/book/research/researchLayout';
import { RevisionKind } from '~/lib/book/revisionKind';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BookHistory } from '~/server/book/BookHistory';
import { ContentStore, SaveStatus } from '~/server/book/ContentStore';
import { ResearchLibrary } from '~/server/book/ResearchLibrary';

const HOOK_TIMEOUT_MS = 180_000;
const isDockerReady = await ThrowawayPostgres.isAvailable();

describe.skipIf(!isDockerReady)(
    'importing the sample book (needs Docker)',
    () => {
        let database: SampleDatabase;
        let store: ContentStore;

        beforeAll(async () => {
            database = await startSampleDatabase();
            store = new ContentStore(database.queries);
        }, HOOK_TIMEOUT_MS);

        afterAll(async () => {
            await database.stop();
        }, HOOK_TIMEOUT_MS);

        it('stores every file exactly as it is on disk, with one imported revision', async () => {
            const names = await readdir(SAMPLE_BOOK.book, { recursive: true });
            const files = names.filter((name) => /\.(?:md|yml)$/u.test(name));

            expect(files).toHaveLength(7);
            await Promise.all(
                files.map(async (name) => {
                    const file = `content/book/${name}`;
                    const [stored, text, versions] = await Promise.all([
                        store.read(file),
                        readFile(path.join(SAMPLE_BOOK.book, name), 'utf8'),
                        new BookHistory(database.queries).versions(file),
                    ]);
                    expect(stored?.text).toBe(text);
                    expect(versions.map(({ kind }) => kind)).toEqual([
                        RevisionKind.Imported,
                    ]);
                }),
            );
        });

        it('has exactly one finding: the chapter reference that went stale', async () => {
            const manuscript = await store.manuscript();
            const { issues, subject } = manuscript.underCheck();
            if (subject === null) throw new Error(JSON.stringify(issues));

            expect(BOOK_CHECKS.run(subject)).toMatchObject([
                {
                    code: BookCheckCode.ChapterReference,
                    detail: { values: { reference: STALE_REFERENCE.text } },
                    file: STALE_REFERENCE.file,
                    line: STALE_REFERENCE.line,
                },
            ]);
        });

        it('lists the research by kind and splits only the long documents', async () => {
            const library = new ResearchLibrary(database.queries);
            const index = await library.index();
            const documents = (index?.kinds ?? []).flatMap(
                (group) => group.documents,
            );

            expect(index?.kinds.map(({ label }) => label)).toEqual([
                'RC dossiers',
                'Clusters',
                'Comparative dossiers',
                'Country studies',
                'Topic studies',
                'Manuscripts',
                'Protocols',
            ]);
            expect(documents).toHaveLength(8);
            const chunks = await Promise.all(
                documents.map(async ({ id }) => {
                    const document = await library.document(id);
                    if (document === null) throw new Error(`${id} is missing`);
                    const layout = layoutResearchDocument(
                        document.body,
                        document.bodyStartLine,
                    );
                    return [id, layout.chunks.length] as const;
                }),
            );
            expect(
                chunks.filter(([, count]) => count > 1).map(([id]) => id),
            ).toEqual(LONG_RESEARCH_IDS);
        });

        it('finds a word in every research document that has it', async () => {
            const result = await new ResearchLibrary(database.queries).search(
                { limit: 50, mode: MatchMode.WholeWord, query: 'لاله' },
                { budgetMs: 30_000 },
            );

            expect(result?.isComplete).toBe(true);
            expect(result?.documents.map(({ id }) => id)).toEqual([
                'countries/netherlands',
            ]);
            expect(result?.documents[0]?.hits.length).toBeGreaterThan(1);
        });

        it('changes nothing when the same folder comes again', async () => {
            const { book, research } = await importContent(database.queries);

            expect(book).toMatchObject({ changed: [], files: 7, removed: [] });
            expect(research?.plan).toEqual({ changes: [], unchanged: 8 });
        });

        it('refuses to replace a saved chapter until it is told to, and keeps it in the history', async () => {
            const file = 'content/book/starting-out.md';
            const imported = await store.read(file);
            if (imported === null) throw new Error('the chapter is missing');
            const text = `${imported.text}\nیک خط تازه.\n`;
            const saved = await store.write(file, text, imported.sha256, {
                author: 'Reader',
                kind: RevisionKind.Saved,
            });
            expect(saved.status).toBe(SaveStatus.Saved);

            await expect(importContent(database.queries)).rejects.toThrow(
                'would replace or remove 1 file',
            );
            await expect(store.read(file)).resolves.toMatchObject({ text });

            const { book } = await importContent(
                database.queries,
                SAMPLE_BOOK.content,
                true,
            );
            expect(book?.changed).toEqual([file]);
            await expect(store.read(file)).resolves.toEqual(imported);
            const history = new BookHistory(database.queries);
            const versions = await history.versions(file);
            expect(versions.map(({ kind }) => kind)).toHaveLength(3);
            const edited = versions.find(
                ({ kind }) => kind === RevisionKind.Saved,
            );
            const { before } = await history.diff(
                file,
                edited?.revision ?? '',
                null,
            );
            expect(before).toBe(text);
        });

        it('refuses a folder without a manifest and writes nothing', async () => {
            const folder = await mkdtemp(path.join(tmpdir(), 'empty-content-'));
            try {
                await expect(
                    importContent(database.queries, folder),
                ).rejects.toThrow('has no book or research folder');
                await writeFile(path.join(folder, 'book'), '');
                await expect(
                    importContent(database.queries, folder, true),
                ).rejects.toThrow('has no book or research folder');
            } finally {
                await rm(folder, { force: true, recursive: true });
            }
            await expect(store.read(MANIFEST_FILE)).resolves.not.toBeNull();
        });
    },
);
