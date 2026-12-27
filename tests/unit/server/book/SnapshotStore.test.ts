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

import { afterAll, describe, expect, it, vi } from 'vitest';

import { Severity } from '~/lib/book/checks/Check';
import { compareText } from '~/lib/book/compareText';
import {
    type BookSnapshot,
    BuildState,
    emptySnapshot,
} from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';
import { SnapshotStore } from '~/server/book/SnapshotStore';

const roots: string[] = [];

async function draftWith(
    snapshots: SnapshotStore,
    pdf: string,
): Promise<string> {
    const draft = await snapshots.newDraft();
    await Promise.all([
        writeFile(path.join(draft, 'book.pdf'), pdf),
        writeFile(path.join(draft, 'book.yml'), 'title: باغ'),
    ]);
    return draft;
}

async function store(): Promise<{ dist: string; store: SnapshotStore }> {
    const parent = await mkdtemp(path.join(tmpdir(), 'snapshot-store-'));
    const dist = path.join(parent, 'dist');
    roots.push(dist);
    return { dist, store: new SnapshotStore(dist) };
}

const SUCCEEDED = {
    diagnostics: [],
    durationMs: 300,
    finishedAt: '2026-10-10T08:00:00.000Z',
    state: BuildState.Succeeded,
};

const FAILED = {
    diagnostics: [
        {
            file: 'typst/book.typ',
            line: 3,
            message: 'boom',
            severity: Severity.Error,
        },
    ],
    durationMs: 50,
    finishedAt: '2026-10-10T09:00:00.000Z',
    state: BuildState.Failed,
};

function goodSnapshot(): BookSnapshot {
    return {
        ...emptySnapshot({ title: 'کتاب' }, SUCCEEDED),
        book: { pageCount: 2, pageLabels: ['۱', '۲'], title: 'کتاب' },
        builtAt: '2026-10-10T08:00:00.000Z',
        version: 'c'.repeat(64),
    };
}

afterAll(async () => {
    await Promise.all(
        roots.map((root) =>
            rm(path.join(root, '..'), { force: true, recursive: true }),
        ),
    );
});

describe('SnapshotStore.write and read', () => {
    it('writes atomically and reads back a validated snapshot', async () => {
        const { dist, store: snapshots } = await store();

        await snapshots.write(goodSnapshot());

        await expect(snapshots.read()).resolves.toEqual(goodSnapshot());
        const files = await readdir(dist);

        expect(files).toEqual(['book.snapshot.json']);
    });

    it('reads nothing when there is no snapshot or it is not valid', async () => {
        const { dist, store: snapshots } = await store();

        await expect(snapshots.read()).resolves.toBeNull();
        await mkdir(dist, { recursive: true });
        await writeFile(
            path.join(dist, 'book.snapshot.json'),
            '{"schemaVersion": 99}',
        );
        await expect(snapshots.read()).resolves.toBeNull();
    });
});

describe('SnapshotStore.read', () => {
    it('reads the text once and again only after a new build', async () => {
        const { store: snapshots } = await store();
        await snapshots.write(goodSnapshot());

        const first = await snapshots.read();
        const again = await snapshots.read();
        await snapshots.writeBuild(FAILED, { title: 'کتاب' });
        const failed = await snapshots.read();

        expect(again).toBe(first);
        expect(failed).not.toBe(first);
        expect(first?.build.state).toBe(BuildState.Succeeded);
        expect(failed?.build.state).toBe(BuildState.Failed);
    });
});

describe('SnapshotStore.readRaw', () => {
    it('serves the file with an ETag that changes only when the file changes', async () => {
        const { store: snapshots } = await store();
        await expect(snapshots.readRaw()).resolves.toBeNull();
        await snapshots.write(goodSnapshot());

        const first = await snapshots.readRaw();
        const again = await snapshots.readRaw();
        await snapshots.writeBuild(FAILED, { title: 'کتاب' });
        const failed = await snapshots.readRaw();

        expect(first?.etag).toMatch(/^"[\da-f]{40}"$/u);
        expect(again?.etag).toBe(first?.etag);
        expect(failed?.etag).not.toBe(first?.etag);
        expect(JSON.parse(failed?.body ?? '{}')).toMatchObject({
            build: FAILED,
            version: 'c'.repeat(64),
        });
    });
});

describe('SnapshotStore.isReadable', () => {
    it('checks a file once, however often it is served', async () => {
        const check = vi.spyOn(bookSnapshotSchema, 'safeParse');
        const { store: snapshots } = await store();
        await snapshots.write(goodSnapshot());

        for (let request = 0; request < 3; request += 1) {
            const raw = await snapshots.readRaw();
            expect(raw !== null && snapshots.isReadable(raw)).toBe(true);
        }
        expect(check).toHaveBeenCalledTimes(1);

        await snapshots.writeBuild(FAILED, { title: 'کتاب' });
        const failed = await snapshots.readRaw();
        expect(failed !== null && snapshots.isReadable(failed)).toBe(true);
        expect(check).toHaveBeenCalledTimes(2);
        check.mockRestore();
    });
});

describe('SnapshotStore.writeBuild', () => {
    it('rewrites only the build and keeps the last good book', async () => {
        const { store: snapshots } = await store();
        await snapshots.write(goodSnapshot());

        const written = await snapshots.writeBuild(FAILED, { title: 'کتاب' });

        expect(written).toEqual({ ...goodSnapshot(), build: FAILED });
        await expect(snapshots.read()).resolves.toEqual({
            ...goodSnapshot(),
            build: FAILED,
        });
    });

    it('refreshes the checks and the book.yml sha it is given', async () => {
        const { store: snapshots } = await store();
        await snapshots.write({
            ...goodSnapshot(),
            manifestSha: 'a'.repeat(64),
        });
        const checks = [
            {
                code: 'emoji',
                file: 'content/book/part-1/one.md',
                line: 2,
                message: 'has an emoji',
                severity: Severity.Warning,
            },
        ];

        const written = await snapshots.writeBuild(
            FAILED,
            { title: 'کتاب' },
            { checks, manifestSha: 'e'.repeat(64) },
        );

        expect(written).toEqual({
            ...goodSnapshot(),
            build: FAILED,
            checks,
            manifestSha: 'e'.repeat(64),
        });
        await expect(snapshots.read()).resolves.toEqual(written);
    });

    it('writes an empty snapshot when the book has never built', async () => {
        const { store: snapshots } = await store();

        await expect(
            snapshots.writeBuild(FAILED, {
                subtitle: 'زیرعنوان',
                title: 'کتاب',
            }),
        ).resolves.toEqual(
            emptySnapshot({ subtitle: 'زیرعنوان', title: 'کتاب' }, FAILED),
        );
    });
});

describe('SnapshotStore.writeBuild before the first good book', () => {
    it('takes the title of the book from the newest attempt', async () => {
        const { store: snapshots } = await store();
        await snapshots.writeBuild(FAILED, { title: '' });

        const written = await snapshots.writeBuild(FAILED, { title: 'باغ' });

        expect(written).toEqual(emptySnapshot({ title: 'باغ' }, FAILED));
        await expect(snapshots.read()).resolves.toEqual(written);
    });
});

describe('SnapshotStore versions', () => {
    it('keeps the last three built books, each PDF with the sources it was built from', async () => {
        const { dist, store: snapshots } = await store();
        const versions = ['1', '2', '3', '4'].map((digit) => digit.repeat(64));
        for (const [index, version] of versions.entries()) {
            await snapshots.adopt(
                await draftWith(snapshots, `pdf ${String(index)}`),
                version,
            );
            const when = new Date(Date.UTC(2026, 9, 10, 8, index));
            await utimes(snapshots.pdfPath(version) ?? '', when, when);
        }

        const [pdfs, sources] = await Promise.all([
            readdir(path.join(dist, 'versions')),
            readdir(path.join(dist, 'sources')),
        ]);

        expect(pdfs.toSorted(compareText)).toEqual(
            versions.slice(1).map((version) => `${version}.pdf`),
        );
        expect(sources.toSorted(compareText)).toEqual(versions.slice(1));
        await expect(
            readFile(snapshots.pdfPath(versions[3] ?? '') ?? '', 'utf8'),
        ).resolves.toBe('pdf 3');
        await expect(
            Promise.all(
                versions.map((version) => snapshots.hasVersion(version)),
            ),
        ).resolves.toEqual([false, true, true, true]);
    });

    it('keeps the version it just adopted, however old its file is', async () => {
        const { store: snapshots } = await store();
        const versions = ['1', '2', '3'].map((digit) => digit.repeat(64));
        for (const version of versions) {
            await snapshots.adopt(await draftWith(snapshots, 'pdf'), version);
        }
        const draft = await draftWith(snapshots, 'pdf');
        const old = new Date('2020-01-01T00:00:00Z');
        await utimes(path.join(draft, 'book.pdf'), old, old);

        await snapshots.adopt(draft, '4'.repeat(64));

        await expect(snapshots.hasVersion('4'.repeat(64))).resolves.toBe(true);
    });

    it('adopts the same version again without losing its sources', async () => {
        const { store: snapshots } = await store();
        const version = 'a'.repeat(64);
        await snapshots.adopt(await draftWith(snapshots, 'pdf'), version);
        const again = await draftWith(snapshots, 'pdf');

        await snapshots.adopt(again, version);
        await snapshots.discardDraft(again);

        await expect(snapshots.hasVersion(version)).resolves.toBe(true);
        const source = await snapshots.sourceOf(version);
        await expect(readdir(source ?? '')).resolves.toEqual(['book.yml']);
    });

    it('only counts a version that still has both its PDF and its sources', async () => {
        const { dist, store: snapshots } = await store();
        const version = 'a'.repeat(64);
        await snapshots.adopt(await draftWith(snapshots, 'pdf'), version);
        await rm(path.join(dist, 'sources', version), { recursive: true });

        await expect(snapshots.hasVersion(version)).resolves.toBe(false);
        await expect(snapshots.sourceOf(version)).resolves.toBeNull();
        await expect(snapshots.sourceOf('../versions')).resolves.toBeNull();
    });

    it('sweeps drafts a stopped build left behind an hour ago, and leaves newer ones', async () => {
        const { store: snapshots } = await store();
        const abandoned = await snapshots.newDraft();
        const current = await snapshots.newDraft();
        const longAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
        await utimes(abandoned, longAgo, longAgo);

        const next = await snapshots.newDraft();

        const left = await readdir(path.dirname(next));
        expect(new Set(left)).toEqual(
            new Set([path.basename(current), path.basename(next)]),
        );
    });

    it('only gives paths for real version ids', () => {
        const snapshots = new SnapshotStore('/book/dist');

        expect(snapshots.pdfPath('d'.repeat(64))).toBe(
            path.join('/book/dist', 'versions', `${'d'.repeat(64)}.pdf`),
        );
        expect(snapshots.pdfPath('../../etc/passwd')).toBeNull();
        expect(snapshots.pdfPath('D'.repeat(64))).toBeNull();
        expect(snapshots.pdfPath('d'.repeat(63))).toBeNull();
    });

    it('keeps built PDFs only under a version id', async () => {
        const { store: snapshots } = await store();
        const draft = await draftWith(snapshots, 'pdf');

        await expect(snapshots.adopt(draft, 'e'.repeat(40))).rejects.toThrow(
            `${'e'.repeat(40)} is not a PDF version id`,
        );
    });

    it('serves highlighted PDFs from their own folder, so pruning versions never touches them', () => {
        const snapshots = new SnapshotStore('/book/dist');

        expect(snapshots.highlightDirectory).toBe(
            path.join('/book/dist', 'search'),
        );
        expect(snapshots.pdfPath('e'.repeat(40))).toBe(
            path.join('/book/dist', 'search', `${'e'.repeat(40)}.pdf`),
        );
    });
});
