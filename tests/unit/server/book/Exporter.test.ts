import {
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    utimes,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
    type BookSnapshot,
    BuildState,
    emptySnapshot,
    EntryKind,
} from '~/lib/book/snapshot';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { Exporter, ExportStatus } from '~/server/book/Exporter';
import { SnapshotStore } from '~/server/book/SnapshotStore';
import { TypstTool } from '~/server/book/TypstTool';

import { writeExecutable } from './fakeExecutables';

const root = await mkdtemp(path.join(tmpdir(), 'exporter-'));
const bin = path.join(root, 'bin');
const calls = path.join(root, 'calls.txt');
const output = path.join(root, 'output');
const exportsFolder = path.join(output, 'exports');
const VERSION = 'a'.repeat(64);
const store = new SnapshotStore(output);
const exporter = new Exporter(
    new BookWorkspace(root, output),
    store,
    new TypstTool(bin),
);

const SNAPSHOT: BookSnapshot = {
    ...emptySnapshot(
        { title: 'باغ' },
        {
            diagnostics: [],
            durationMs: 10,
            finishedAt: '2026-10-10T08:00:00.000Z',
            state: BuildState.Succeeded,
        },
    ),
    book: { pageCount: 20, pageLabels: [], title: 'باغ' },
    builtAt: '2026-10-10T08:00:00.000Z',
    chapters: [
        {
            label: 'فصل صفر',
            number: 0,
            pages: { end: 6, start: 3 },
            part: null,
            planned: false,
            sections: [],
            title: 'پیش از کاشت',
            words: 0,
        },
    ],
    entries: [
        { kind: EntryKind.Chapter, number: 0 },
        { kind: EntryKind.Note, number: 1 },
    ],
    notes: [
        {
            label: 'یادداشت',
            number: 1,
            pages: { end: 8, start: 7 },
            planned: false,
            sections: [],
            title: 'بذر',
            words: 0,
        },
    ],
    version: VERSION,
};

const TYPST = `echo "$*" >> "${calls}"
if [ -f "${root}/typst-fails" ]; then echo "error: boom" >&2; exit 1; fi
for output; do :; done
printf 'pages of the book' > "$output"`;

async function typstCalls(): Promise<string[]> {
    const text = await readFile(calls, 'utf8');
    return text.trimEnd().split('\n').filter(Boolean);
}

beforeAll(async () => {
    await writeExecutable(bin, 'typst', TYPST);
});

beforeEach(async () => {
    await Promise.all([
        rm(output, { force: true, recursive: true }),
        rm(path.join(root, 'typst-fails'), { force: true }),
        writeFile(calls, ''),
    ]);
    await mkdir(path.join(output, 'sources', VERSION), { recursive: true });
    await store.write(SNAPSHOT);
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('Exporter', () => {
    it('typesets only the pages asked for, from the sources of the built version', async () => {
        const result = await exporter.export({ chapter: 0 });

        expect(result).toEqual({
            file: path.join(exportsFolder, 'aaaaaaaaaaaa-book-ch00.pdf'),
            name: 'book-ch00.pdf',
            pages: { end: 6, start: 3 },
            status: ExportStatus.Ready,
        });
        const [call = ''] = await typstCalls();
        expect(call).toContain('--pages 3-6 ');
        expect(call).toContain(
            path.join(output, 'sources', VERSION, 'typst', 'book.typ'),
        );
        await expect(readdir(exportsFolder)).resolves.toEqual([
            'aaaaaaaaaaaa-book-ch00.pdf',
        ]);
    });

    it('exports notes and pages under a name that says what they are', async () => {
        await expect(exporter.export({ note: 1 })).resolves.toMatchObject({
            name: 'book-note-01.pdf',
            pages: { end: 8, start: 7 },
        });
        await expect(
            exporter.export({ pages: { end: 12, start: 10 } }),
        ).resolves.toMatchObject({ name: 'book-p10-12.pdf' });
    });

    it('reuses an export of the same version, but not of an older one', async () => {
        const first = await exporter.export({ chapter: 0 });
        await expect(exporter.export({ chapter: 0 })).resolves.toEqual(first);
        await expect(typstCalls()).resolves.toHaveLength(1);

        const newer = 'b'.repeat(64);
        await mkdir(path.join(output, 'sources', newer));
        await store.write({ ...SNAPSHOT, version: newer });
        await exporter.export({ chapter: 0 });

        await expect(typstCalls()).resolves.toHaveLength(2);
    });

    it('explains a chapter, note or page that is not in the book', async () => {
        await expect(exporter.export({ chapter: 4 })).resolves.toEqual({
            message: 'There is no chapter 4; the book has chapters 0.',
            status: ExportStatus.Unknown,
        });
        await expect(exporter.export({ note: 2 })).resolves.toEqual({
            message: 'There is no note 2; the book has notes 1.',
            status: ExportStatus.Unknown,
        });
        await expect(
            exporter.export({ pages: { end: 25, start: 19 } }),
        ).resolves.toEqual({
            message: 'Page 25 does not exist; the book has 20 pages.',
            status: ExportStatus.Unknown,
        });
        await expect(typstCalls()).resolves.toEqual([]);
    });

    it('waits for a build when there is no built book or its sources are gone', async () => {
        await rm(path.join(output, 'sources', VERSION), { recursive: true });
        const withoutSources = await exporter.export({ chapter: 0 });
        await store.write({ ...SNAPSHOT, version: null });
        const neverBuilt = await exporter.export({ chapter: 0 });
        await rm(output, { recursive: true });
        const withoutSnapshot = await exporter.export({ chapter: 0 });

        expect([withoutSources, neverBuilt, withoutSnapshot]).toEqual(
            Array.from({ length: 3 }, () => ({ status: ExportStatus.Stale })),
        );
    });

    it('leaves nothing behind when Typst fails, and tries again the next time', async () => {
        await writeFile(path.join(root, 'typst-fails'), '');
        await expect(exporter.export({ chapter: 0 })).rejects.toThrow(
            'Exporting pages 3-6 failed: error: boom',
        );
        await expect(readdir(exportsFolder)).resolves.toEqual([]);

        await rm(path.join(root, 'typst-fails'));
        await expect(exporter.export({ chapter: 0 })).resolves.toMatchObject({
            status: ExportStatus.Ready,
        });
    });

    it('keeps only the newest exports', async () => {
        await mkdir(exportsFolder, { recursive: true });
        await Promise.all(
            Array.from({ length: 14 }, async (_, index) => {
                const file = path.join(
                    exportsFolder,
                    `old-${String(index)}.pdf`,
                );
                await writeFile(file, 'old');
                const when = new Date(Date.UTC(2026, 0, 1 + index));
                await utimes(file, when, when);
            }),
        );

        await exporter.export({ chapter: 0 });

        const kept = await readdir(exportsFolder);
        expect(kept).toHaveLength(12);
        expect(kept).toContain('aaaaaaaaaaaa-book-ch00.pdf');
        expect(kept).toContain('old-13.pdf');
        expect(kept).not.toContain('old-2.pdf');
    });
});
