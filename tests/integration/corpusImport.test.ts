import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';
import { writeDocx } from '~tests/stubs/writeDocx';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { FileChange } from '~/lib/book/corpus/researchArchive';
import { sha256File } from '~/server/book/atomicFiles';
import { BsdtarTool } from '~/server/book/BsdtarTool';
import { MarkdownCache } from '~/server/book/MarkdownCache';
import { PandocMarkdown } from '~/server/book/PandocMarkdown';
import { ResearchArchive } from '~/server/book/ResearchArchive';
import {
    type ImportResult,
    ResearchImporter,
} from '~/server/book/ResearchImporter';
import { ResearchLibrary } from '~/server/book/ResearchLibrary';

const run = promisify(execFile);
const HOOK_TIMEOUT_MS = 180_000;
const CLUSTER = ' خوشه ۲_.docx';
const DOSSIER = 'P01-RC01 خاک.docx';
const COUNTRY = 'هلند.docx';
const PROSE =
    'باغبان هر روز خاک گلدان را می‌سنجد، برگ‌ها را می‌شمارد، آب را اندازه می‌گیرد و دیده‌های خود را پیش از غروب در دفترچه کوچک بام می‌نویسد تا سال آینده بداند کدام بذر زودتر جوانه زد و کدام گلدان بیشتر آب خواست.';
const DOCUMENTS: Readonly<Record<string, string>> = {
    [CLUSTER]: `# گلدان‌ها\n\n${PROSE}\n`,
    [COUNTRY]: `# لاله‌ها\n\n${PROSE}\n`,
    [DOSSIER]: `# بخش ۱ ـ بهار\n\n${PROSE}\n\n# بخش ۱ ـ پاییز\n\n${PROSE}\n`,
};

const [isDockerReady, pandoc, bsdtar] = await Promise.all([
    ThrowawayPostgres.isAvailable(),
    new PandocMarkdown().find(),
    new BsdtarTool().find(),
]);

describe.skipIf(!isDockerReady || pandoc === null || bsdtar === null)(
    'importing a folder of Word documents (needs Docker, Pandoc and bsdtar)',
    () => {
        let database: SampleDatabase;
        let importer: ResearchImporter;
        let workspace: string;
        let folder: string;

        beforeAll(async () => {
            workspace = await mkdtemp(path.join(tmpdir(), 'corpus-import-'));
            folder = path.join(workspace, 'export');
            await mkdir(folder);
            [database] = await Promise.all([
                startEmptyDatabase(),
                ...Object.entries(DOCUMENTS).map(([name, text]) =>
                    writeDocx(path.join(folder, name), text),
                ),
                writeFile(path.join(folder, '~$lock.docx'), ''),
            ]);
            importer = new ResearchImporter(
                new MarkdownCache(
                    new PandocMarkdown(),
                    path.join(workspace, 'cache'),
                ),
                new BsdtarTool(),
                new ResearchArchive(database.queries),
            );
        }, HOOK_TIMEOUT_MS);

        afterAll(async () => {
            await Promise.all([
                database.stop(),
                rm(workspace, { force: true, recursive: true }),
            ]);
        }, HOOK_TIMEOUT_MS);

        const importFolder = (
            options: {
                canReplace?: boolean;
                isDryRun?: boolean;
                titles?: string;
            } = {},
        ): Promise<ImportResult> =>
            importer.run({
                canReplace: false,
                inputs: [folder],
                isDryRun: false,
                ...options,
            });

        const library = () => new ResearchLibrary(database.queries);

        it('writes nothing on a dry run', async () => {
            const { plan } = await importFolder({ isDryRun: true });

            expect(plan.changes).toHaveLength(3);
            await expect(library().isImported()).resolves.toBe(false);
        });

        it('stores each document under its id, with its parts and its source hash', async () => {
            const { cached, plan } = await importFolder();

            expect(cached).toBe(0);
            expect(plan.changes).toEqual(
                ['clusters/c02', 'countries/netherlands', 'rc/p01-rc01'].map(
                    (id) => ({ change: FileChange.Create, path: id }),
                ),
            );
            const index = await library().index();
            const documents = index?.kinds.flatMap((kind) => kind.documents);
            expect(documents?.map(({ id, title }) => [id, title])).toEqual([
                ['rc/p01-rc01', 'P01-RC01 خاک'],
                ['clusters/c02', 'خوشه ۲'],
                ['countries/netherlands', 'هلند'],
            ]);
            expect(documents?.[0]?.parts.map(({ title }) => title)).toEqual([
                'بخش ۱ ـ بهار',
                'بخش ۱ ـ پاییز',
            ]);
            const [document, sha256] = await Promise.all([
                library().document('clusters/c02'),
                sha256File(path.join(folder, CLUSTER)),
            ]);
            expect(document).toMatchObject({
                source: CLUSTER.trim(),
                title: 'خوشه ۲',
            });
            expect(document?.body).toContain(PROSE);
            const rows =
                await database.queries.query.researchDocuments.findMany();
            expect(
                rows.find(({ id }) => id === 'clusters/c02')?.text,
            ).toContain(`sha256: ${sha256}\nkind: cluster\nid: clusters/c02\n`);
        });

        it('changes nothing on a second import and reads the cache', async () => {
            const { cached, plan } = await importFolder();

            expect(plan).toEqual({ changes: [], unchanged: 3 });
            expect(cached).toBe(3);
        });

        it('deletes a document only when it is told to', async () => {
            await unlink(path.join(folder, COUNTRY));

            await expect(importFolder()).rejects.toThrow(
                'would delete 1 research document',
            );
            await expect(
                library().document('countries/netherlands'),
            ).resolves.not.toBeNull();

            await importFolder({ canReplace: true });
            await expect(
                library().document('countries/netherlands'),
            ).resolves.toBeNull();
        });

        it('reads a zip download and names a document from the titles file', async () => {
            const archive = path.join(workspace, 'export.zip');
            const titles = path.join(workspace, 'titles.json');
            await Promise.all([
                run('bsdtar', [
                    '-a',
                    '-cf',
                    archive,
                    '-C',
                    workspace,
                    'export',
                ]),
                writeFile(
                    titles,
                    JSON.stringify([
                        {
                            kind: DocumentKind.Protocol,
                            slug: 'cluster-two',
                            title: 'خوشه',
                        },
                    ]),
                ),
            ]);
            const plain = path.join(folder, 'خوشه باغبان‌ها.docx');
            const withoutTitles = await importer.run({
                canReplace: false,
                inputs: [archive],
                isDryRun: true,
            });
            await writeDocx(plain, DOCUMENTS[CLUSTER] ?? '');
            const { plan } = await importFolder({ isDryRun: true, titles });
            await unlink(plain);

            expect(withoutTitles.plan).toEqual({ changes: [], unchanged: 2 });
            expect(plan.changes).toEqual([
                { change: FileChange.Create, path: 'protocols/cluster-two' },
            ]);
        });

        it('refuses two files that would become one document', async () => {
            const twin = path.join(folder, 'خوشه ۲.docx');
            await writeDocx(twin, DOCUMENTS[CLUSTER] ?? '');

            await expect(importFolder()).rejects.toThrow('clusters/c02');
            await unlink(twin);
        });
    },
);
