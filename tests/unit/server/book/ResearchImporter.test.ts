import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    FileChange,
    type ImportPlan,
    planChanges,
} from '~/lib/book/corpus/researchArchive';
import {
    researchFingerprint,
    type ResearchRecord,
} from '~/lib/book/research/researchRecord';
import type { ArchiveExtractor } from '~/server/book/BsdtarTool';
import { MarkdownCache } from '~/server/book/MarkdownCache';
import type { DocxToMarkdown } from '~/server/book/PandocMarkdown';
import type { ResearchArchive } from '~/server/book/ResearchArchive';
import {
    type ImportRequest,
    ResearchImporter,
} from '~/server/book/ResearchImporter';

const PARAGRAPH = Array.from({ length: 40 }, (_, index) => `واژه${index}`).join(
    ' ',
);
const MARKDOWN: ReadonlyMap<string, string> = new Map([
    ['P16-RC01.docx', `# **P16-RC01 ـ مرور**\n\n${PARAGRAPH}\n`],
    [
        'بخش دوم.docx',
        `# **فصل ششم**\n\n# **پشت‌بام**\n\n${PARAGRAPH}\n\nاین نسخه، نسخه نهایی است.\n`,
    ],
    ['خوشه ۱.docx', `# **C01 ـ مرز**\n\n${PARAGRAPH}\n\n# **D = 4**\n`],
    ['دفتر باغ.docx', `# دفتر\n\n${PARAGRAPH}\n`],
]);

const EXPORT = ['P16-RC01.docx', 'بخش دوم.docx', 'خوشه ۱.docx'];
const root = await mkdtemp(path.join(tmpdir(), 'research-importer-'));

class MemoryArchive implements Pick<ResearchArchive, 'plan' | 'replaceWith'> {
    readonly records = new Map<string, ResearchRecord>();
    writes = 0;

    constructor(...stored: readonly ResearchRecord[]) {
        for (const record of stored) this.records.set(record.id, record);
    }

    plan(records: readonly ResearchRecord[]): Promise<ImportPlan> {
        const stored = this.records.values().toArray();
        const plan = planChanges(fingerprints(records), fingerprints(stored));
        return Promise.resolve(plan);
    }

    replaceWith(records: readonly ResearchRecord[]): Promise<void> {
        this.writes += 1;
        this.records.clear();
        for (const record of records) this.records.set(record.id, record);
        return Promise.resolve();
    }
}

const STALE: ResearchRecord = {
    id: 'clusters/c99',
    kind: DocumentKind.Cluster,
    parts: [],
    text: 'کهنه',
    title: 'خوشه ۹۹',
    words: 1,
};

interface Sources {
    readonly archive: MemoryArchive;
    readonly extractor: ArchiveExtractor;
}

class FakePandoc implements DocxToMarkdown {
    async fingerprint(): Promise<string> {
        return 'fake pandoc';
    }

    async toMarkdown(docxPath: string): Promise<string> {
        const markdown = MARKDOWN.get(path.basename(docxPath));
        if (markdown === undefined)
            throw new Error(`no fixture for ${docxPath}`);
        return markdown;
    }
}

class FakeZip implements ArchiveExtractor {
    readonly folders: string[] = [];

    constructor(private readonly entries: readonly string[]) {}

    async extract(_archive: string, directory: string): Promise<void> {
        this.folders.push(directory);
        await writeFiles(directory, this.entries);
    }
}

async function exportFolder(...names: string[]): Promise<string> {
    const folder = await mkdtemp(path.join(root, 'export-'));
    await writeFiles(folder, names);
    return folder;
}

function fingerprints(records: readonly ResearchRecord[]): Map<string, string> {
    return new Map(
        records.map((record) => [record.id, researchFingerprint(record)]),
    );
}

function importer({
    archive = new MemoryArchive(),
    extractor = new FakeZip([]),
}: Partial<Sources> = {}) {
    return new ResearchImporter(
        new MarkdownCache(new FakePandoc(), path.join(root, 'cache')),
        extractor,
        archive,
    );
}

function request(
    inputs: readonly string[],
    options: Partial<Omit<ImportRequest, 'inputs'>> = {},
): ImportRequest {
    return {
        canReplace: false,
        inputs,
        isDryRun: false,
        ...options,
    };
}

async function writeFiles(
    folder: string,
    names: readonly string[],
): Promise<void> {
    await Promise.all(
        names.map(async (name) => {
            const file = path.join(folder, name);
            await mkdir(path.dirname(file), { recursive: true });
            await writeFile(file, `docx ${path.basename(name)}`);
        }),
    );
}

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('ResearchImporter', () => {
    it('imports every document under its id, cleaned, with its source, parts and words', async () => {
        const input = await exportFolder(...EXPORT);
        const archive = new MemoryArchive();
        const progress: string[] = [];

        const result = await importer({ archive }).run(
            request([input]),
            (done, total) => {
                progress.push(`${done}/${total}`);
            },
        );

        expect(result).toMatchObject({
            cached: 0,
            documents: 3,
            removedBlocks: 1,
        });
        expect(result.plan.changes.map(({ path: id }) => id)).toEqual([
            'clusters/c01',
            'manuscripts/part-2',
            'rc/p16-rc01',
        ]);
        expect(progress).toEqual(['0/3', '1/3', '2/3', '3/3']);
        expect(archive.records.keys().toArray()).toEqual([
            'rc/p16-rc01',
            'clusters/c01',
            'manuscripts/part-2',
        ]);
        const manuscript = archive.records.get('manuscripts/part-2');
        expect(manuscript?.text).toContain('source: بخش دوم.docx');
        expect(manuscript?.text).toContain(
            'kind: manuscript\nid: manuscripts/part-2\n---',
        );
        expect(manuscript?.text).toContain(
            `# فصل ششم: پشت‌بام\n\n${PARAGRAPH}\n`,
        );
        expect(manuscript?.text).not.toContain('این نسخه');
    });

    it('counts the lines of each part from the top of the stored text', async () => {
        const archive = new MemoryArchive();
        await importer({ archive }).run(
            request([await exportFolder('خوشه ۱.docx')]),
        );

        const cluster = archive.records.get('clusters/c01');
        const [part] = cluster?.parts ?? [];
        const lines = cluster?.text.split('\n') ?? [];

        expect(cluster?.words).toBeGreaterThanOrEqual(40);
        expect(part?.title).toBe('C01 ـ مرز');
        expect(lines[(part?.start ?? 0) - 1]).toBe('# C01 ـ مرز');
        expect(part?.end).toBeLessThanOrEqual(lines.length);
    });

    it('finds documents in nested folders and inside the top folder of a zip, skipping lock and hidden files', async () => {
        const input = await exportFolder(
            'پوشه/زیرپوشه/خوشه ۱.docx',
            'پوشه/~$خوشه ۱.docx',
            '.پنهان.docx',
            '.trash/P16-RC01.docx',
            '__MACOSX/._بخش دوم.docx',
        );
        const download = path.join(root, 'nested.ZIP');
        await writeFile(download, 'zip');
        const archive = new MemoryArchive();

        const result = await importer({
            archive,
            extractor: new FakeZip(['My Drive/P16-RC01.docx']),
        }).run(request([input, download]));

        expect(result.documents).toBe(2);
        expect(archive.records.keys().toArray()).toEqual([
            'rc/p16-rc01',
            'clusters/c01',
        ]);
    });

    it('fails without touching the archive when the inputs hold no document', async () => {
        const empty = await mkdtemp(path.join(root, 'empty-'));
        const archive = new MemoryArchive(STALE);

        await expect(
            importer({ archive }).run(request([empty], { canReplace: true })),
        ).rejects.toThrow(/No \.docx files found/u);
        expect(archive.writes).toBe(0);
    });

    it('changes nothing when the same export is imported again, and reads it from the cache', async () => {
        const input = await exportFolder(...EXPORT);
        const archive = new MemoryArchive();
        await importer({ archive }).run(request([input]));

        const again = await importer({ archive }).run(request([input]));

        expect(again.plan).toEqual({ changes: [], unchanged: 3 });
        expect(again.cached).toBe(3);
    });

    it('only reports what it would do on a dry run', async () => {
        const input = await exportFolder('P16-RC01.docx');
        const archive = new MemoryArchive(STALE);
        const cacheless = new ResearchImporter(
            new MarkdownCache(new FakePandoc(), path.join(root, 'dry-cache')),
            new FakeZip([]),
            archive,
        );

        const result = await cacheless.run(
            request([input], { isDryRun: true }),
        );

        expect(result.plan.changes).toEqual([
            { change: FileChange.Delete, path: 'clusters/c99' },
            { change: FileChange.Create, path: 'rc/p16-rc01' },
        ]);
        expect(archive.writes).toBe(0);
        expect(existsSync(path.join(root, 'dry-cache'))).toBe(false);
    });

    it('deletes documents that left the export only when it is allowed to', async () => {
        const input = await exportFolder('P16-RC01.docx');
        const archive = new MemoryArchive(STALE);

        await expect(
            importer({ archive }).run(request([input])),
        ).rejects.toThrow(
            /would delete 1 research document .*clusters\/c99.*--yes/su,
        );
        expect(archive.writes).toBe(0);

        await importer({ archive }).run(request([input], { canReplace: true }));
        expect(archive.records.keys().toArray()).toEqual(['rc/p16-rc01']);
    });

    it('reads Drive zip downloads through a temporary folder it removes afterwards, also when it fails', async () => {
        const download = path.join(root, 'drive-download-1.zip');
        await writeFile(download, 'zip');
        const good = new FakeZip(['P16-RC01.docx', 'خوشه ۱.docx']);
        const bad = new FakeZip(['unknown.docx']);

        await expect(
            importer({ extractor: good }).run(request([download])),
        ).resolves.toMatchObject({ documents: 2 });
        await expect(
            importer({ extractor: bad }).run(request([download])),
        ).rejects.toThrow('no fixture');

        const folders = [...good.folders, ...bad.folders];
        expect(folders).toHaveLength(2);
        expect(folders.map((folder) => existsSync(folder))).toEqual([
            false,
            false,
        ]);
    });

    it('refuses two files that would become the same research document', async () => {
        const input = await exportFolder('خوشه ۱.docx', ' خوشه ۱.docx');
        const archive = new MemoryArchive();

        await expect(
            importer({ archive }).run(request([input])),
        ).rejects.toThrow(
            /^(?=.*clusters\/c01)(?=.*«خوشه ۱»)(?=.*«⎵خوشه ۱»)/su,
        );
        expect(archive.writes).toBe(0);
    });

    it('names documents after a file with known titles', async () => {
        const plain = await exportFolder('خوشه ۱.docx');
        const titles = path.join(root, 'titles.json');
        await writeFile(
            titles,
            JSON.stringify([
                {
                    kind: DocumentKind.Topic,
                    slug: 'garden-notes',
                    title: 'دفتر',
                },
            ]),
        );
        const extractor = new FakeZip(['دفتر باغ.docx']);
        const download = path.join(root, 'titles.zip');
        await writeFile(download, 'zip');
        const archive = new MemoryArchive();

        await importer({ archive, extractor }).run(
            request([download, plain], { titles }),
        );

        expect(archive.records.keys().toArray()).toEqual([
            'clusters/c01',
            'topics/garden-notes',
        ]);
    });

    it('explains a file with titles it cannot read', async () => {
        const input = await exportFolder('خوشه ۱.docx');
        const titles = path.join(root, 'broken-titles.json');
        await writeFile(titles, '[');

        await expect(
            importer().run(request([input], { titles })),
        ).rejects.toThrow(/broken-titles\.json is not a list of titles/u);
    });

    it('refuses the same file name in two inputs', async () => {
        const first = await exportFolder('P16-RC01.docx');
        const second = await exportFolder('P16-RC01.docx');

        await expect(importer().run(request([first, second]))).rejects.toThrow(
            /«P16-RC01» appears in more than one input/u,
        );
    });

    it('rejects an input that does not exist or is neither a folder nor a zip download', async () => {
        const missing = path.join(root, 'nowhere');
        const file = path.join(root, 'notes.txt');
        await writeFile(file, 'x');

        await expect(importer().run(request([file]))).rejects.toThrow(
            /neither a folder nor a \.zip/u,
        );
        await expect(importer().run(request([missing]))).rejects.toThrow(
            'nowhere does not exist',
        );
    });
});
