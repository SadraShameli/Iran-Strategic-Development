import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import type { Manuscript } from '~/server/book/Manuscript';

import { Severity } from '~/lib/book/checks/Check';
import { BuildState, emptySnapshot } from '~/lib/book/snapshot';
import { sha256Of } from '~/server/book/atomicFiles';
import { PdfReader } from '~/server/book/PdfReader';
import { SnapshotBuilder } from '~/server/book/SnapshotBuilder';
import { SnapshotStore } from '~/server/book/SnapshotStore';

import { manuscriptOf, UPDATED_AT } from './manuscriptFixtures';

const MANIFEST = `title: باغ
subtitle: راهنمای کاشت
volume: دفتر نخست
contents:
    - part: خاک
      chapters:
          - soil.md
`;
const SOIL = '# خاک برگ\n\nفصل هفتم را ببینید.\n';
const LAYOUT = {
    bookmarks: [
        { level: 1, page: 2, title: 'بخش نخست: خاک', top: 0 },
        { level: 2, page: 3, title: 'فصل نخست: خاک برگ', top: 0 },
    ],
    pageCount: 3,
    pageLabels: ['۱', '۲', '۳'],
};
const BUILD = {
    diagnostics: [],
    durationMs: 10,
    finishedAt: '2026-10-10T08:00:00.000Z',
    state: BuildState.Succeeded,
};
const FAILED = { ...BUILD, state: BuildState.Failed };
const EARLIER_SHA = 'a'.repeat(64);
const EARLIER_CHECK = {
    code: 'emoji',
    file: 'content/book/part-1/one.md',
    message: 'has an emoji',
    severity: Severity.Warning,
};
const STALE_REFERENCE = {
    code: 'chapter-reference',
    detail: {
        values: { number: 7, reference: 'فصل هفتم' },
        variant: 'reference-to-no-chapter',
    },
    file: 'content/book/soil.md',
    line: 3,
    message: 'mentions «فصل هفتم», but the book has no chapter 7',
    severity: Severity.Warning,
};

const roots: string[] = [];

class FixedReader extends PdfReader {
    constructor(private readonly layout = LAYOUT) {
        super();
    }

    override read(): Promise<typeof LAYOUT> {
        return Promise.resolve(this.layout);
    }
}

async function openStore(): Promise<SnapshotStore> {
    const root = await mkdtemp(path.join(tmpdir(), 'snapshot-builder-'));
    roots.push(root);
    return new SnapshotStore(root);
}

async function storeWithEarlierBook(): Promise<SnapshotStore> {
    const store = await openStore();
    await store.write({
        ...emptySnapshot({ title: 'باغ' }, BUILD),
        checks: [EARLIER_CHECK],
        manifestSha: EARLIER_SHA,
        version: 'c'.repeat(64),
    });
    return store;
}

async function succeed(
    store: SnapshotStore,
    manuscript: Manuscript,
    reader = new FixedReader(),
) {
    const { manifest, manifestSha } = manuscript.readManifest();
    if (manifest === null) throw new Error('expected a manifest');
    const draft = await store.newDraft();
    await writeFile(path.join(draft, 'book.pdf'), 'the build');
    return new SnapshotBuilder(store, reader).succeeded(
        { build: BUILD, draft, manuscript },
        manifest,
        manifestSha,
    );
}

afterAll(async () => {
    await Promise.all(
        roots.map((root) => rm(root, { force: true, recursive: true })),
    );
});

describe('SnapshotBuilder.succeeded', () => {
    it('stores the PDF under the sha256 of its bytes and describes the book it was built from', async () => {
        const store = await openStore();

        const snapshot = await succeed(
            store,
            manuscriptOf(MANIFEST, { 'soil.md': SOIL }),
        );

        const version = sha256Of('the build');
        expect(snapshot).toMatchObject({
            book: {
                pageCount: 3,
                subtitle: 'راهنمای کاشت',
                title: 'باغ',
                volume: 'دفتر نخست',
            },
            build: BUILD,
            builtAt: BUILD.finishedAt,
            chapters: [
                {
                    file: 'content/book/soil.md',
                    modifiedAt: UPDATED_AT.toISOString(),
                    pages: { end: 3, start: 3 },
                    title: 'خاک برگ',
                },
            ],
            checks: [STALE_REFERENCE],
            manifestSha: sha256Of(MANIFEST),
            version,
        });
        await expect(store.read()).resolves.toEqual(snapshot);
        await expect(
            readFile(store.pdfPath(version) ?? '', 'utf8'),
        ).resolves.toBe('the build');
        await expect(store.hasVersion(version)).resolves.toBe(true);
    });

    it('adds the warnings about the PDF to those of Typst', async () => {
        const store = await openStore();

        const { build } = await succeed(
            store,
            manuscriptOf(MANIFEST, { 'soil.md': SOIL }),
            new FixedReader({ ...LAYOUT, bookmarks: [] }),
        );

        expect(build.state).toBe(BuildState.Succeeded);
        expect(build.diagnostics).not.toEqual([]);
        expect(
            build.diagnostics.every(
                ({ severity }) => severity === Severity.Warning,
            ),
        ).toBe(true);
    });
});

describe('SnapshotBuilder.failed', () => {
    it('keeps the last good book but refreshes the checks and the book.yml sha', async () => {
        const store = await storeWithEarlierBook();

        const snapshot = await new SnapshotBuilder(store).failed(
            FAILED,
            manuscriptOf(MANIFEST, { 'soil.md': SOIL }),
        );

        expect(snapshot).toMatchObject({
            build: FAILED,
            checks: [STALE_REFERENCE],
            manifestSha: sha256Of(MANIFEST),
            version: 'c'.repeat(64),
        });
        await expect(store.read()).resolves.toEqual(snapshot);
    });

    it('records the sha256 of a book.yml it cannot parse, and keeps the last checks', async () => {
        const broken = 'title: [\n';

        const snapshot = await new SnapshotBuilder(
            await storeWithEarlierBook(),
        ).failed(FAILED, manuscriptOf(broken));

        expect(snapshot).toMatchObject({
            build: { state: BuildState.Failed },
            checks: [EARLIER_CHECK],
            manifestSha: sha256Of(broken),
        });
    });

    it('keeps the last sha when there is no book.yml to read', async () => {
        const snapshot = await new SnapshotBuilder(
            await storeWithEarlierBook(),
        ).failed(FAILED, manuscriptOf(null));

        expect(snapshot.manifestSha).toBe(EARLIER_SHA);
    });

    it('describes a book that never built by its book.yml', async () => {
        const snapshot = await new SnapshotBuilder(await openStore()).failed(
            FAILED,
            manuscriptOf(MANIFEST, { 'soil.md': SOIL }),
        );

        expect(snapshot).toMatchObject({
            book: {
                pageCount: 0,
                subtitle: 'راهنمای کاشت',
                title: 'باغ',
                volume: 'دفتر نخست',
            },
            version: null,
        });
    });
});
