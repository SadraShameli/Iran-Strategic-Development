import {
    mkdir,
    mkdtemp,
    readdir,
    rm,
    utimes,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type { Manuscript } from '~/server/book/Manuscript';

import { BuildState, EntryKind } from '~/lib/book/snapshot';
import { sha256Of } from '~/server/book/atomicFiles';
import { BookBuilder } from '~/server/book/BookBuilder';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { ContentStore } from '~/server/book/ContentStore';
import { PdfReader } from '~/server/book/PdfReader';
import { SnapshotBuilder } from '~/server/book/SnapshotBuilder';
import { SnapshotStore } from '~/server/book/SnapshotStore';
import { TypstTool } from '~/server/book/TypstTool';

import { writeExecutable } from './fakeExecutables';
import { manuscriptOf } from './manuscriptFixtures';

const TEXTS = { 'soil.md': '# خاک\n' };
const root = await mkdtemp(path.join(tmpdir(), 'build-retries-'));
const project = path.join(root, 'project');
const output = path.join(root, 'output');
const killed = path.join(root, 'killed');
const fails = path.join(root, 'fails');
const store = new SnapshotStore(output);
const HOUR_MS = 60 * 60 * 1000;

class FixedContent extends ContentStore {
    manifest = 'title: باغ\ncontents:\n    - soil.md\n';

    override manuscript(): Promise<Manuscript> {
        return Promise.resolve(manuscriptOf(this.manifest, TEXTS));
    }

    override shas(): Promise<Map<string, string>> {
        return Promise.resolve(
            new Map([
                ['content/book/book.yml', sha256Of(this.manifest)],
                ['content/book/soil.md', sha256Of(TEXTS['soil.md'])],
            ]),
        );
    }
}

class OnePageReader extends PdfReader {
    override read() {
        return Promise.resolve({
            bookmarks: [{ level: 1, page: 1, title: 'فصل نخست: خاک', top: 0 }],
            pageCount: 1,
            pageLabels: ['۱'],
        });
    }
}

const content = new FixedContent();
const builder = new BookBuilder(
    new BookWorkspace(project, output),
    store,
    content,
    new TypstTool(path.join(root, 'bin')),
    new SnapshotBuilder(store, new OnePageReader()),
);

beforeAll(async () => {
    await writeExecutable(
        path.join(root, 'bin'),
        'typst',
        `if [ -f "${killed}" ]; then kill -KILL $$; fi
if [ -f "${fails}" ]; then echo "typst/book.typ:1:1: error: boom" >&2; exit 1; fi
for output; do :; done
echo pdf > "$output"`,
    );
    await Promise.all(
        ['typst', 'fonts', '.next'].map((folder) =>
            mkdir(path.join(project, folder), { recursive: true }),
        ),
    );
});

beforeEach(async () => {
    vi.stubGlobal('bookFailedAttempt', undefined);
    content.manifest = 'title: باغ\ncontents:\n    - soil.md\n';
    await Promise.all(
        [output, killed, fails].map((target) =>
            rm(target, { force: true, recursive: true }),
        ),
    );
    await writeFile(path.join(project, '.next', 'BUILD_ID'), 'first');
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('BookBuilder after a build that could not finish', () => {
    it('tries a killed build again, but only after ten minutes', async () => {
        vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] });
        await writeFile(killed, '');

        const build = await builder.build();

        expect(build.state).toBe(BuildState.Failed);
        expect(build.sourceSha).toBeUndefined();
        await expect(builder.hasTriedCurrentText()).resolves.toBe(true);
        vi.advanceTimersByTime(10 * 60 * 1000);
        await expect(builder.hasTriedCurrentText()).resolves.toBe(false);
    });

    it('does not start without end when the text fails and the last PDF is lost', async () => {
        await builder.build();
        await rm(path.join(output, 'versions'), { recursive: true });
        await expect(builder.hasTriedCurrentText()).resolves.toBe(false);
        await writeFile(fails, '');

        await builder.build();

        await expect(builder.hasTriedCurrentText()).resolves.toBe(true);
    });

    it('waits as well when the failure itself cannot be written down', async () => {
        await writeFile(killed, '');
        const write = vi
            .spyOn(store, 'write')
            .mockRejectedValue(new Error('no space left'));

        await expect(builder.build()).rejects.toThrow('no space left');

        write.mockRestore();
        await expect(builder.hasTriedCurrentText()).resolves.toBe(true);
    });
});

describe('BookBuilder and a new version of the program', () => {
    it('typesets the same text again', async () => {
        await builder.build();
        await expect(builder.hasTriedCurrentText()).resolves.toBe(true);

        await writeFile(path.join(project, '.next', 'BUILD_ID'), 'second');

        await expect(builder.hasTriedCurrentText()).resolves.toBe(false);
    });
});

describe('the snapshot after a failed build', () => {
    it('keeps the sha of the book.yml whose chapters it still shows', async () => {
        await builder.build();
        const before = await store.read();
        content.manifest =
            'title: باغ\ncontents:\n    - planned: آب\n    - soil.md\n';
        await writeFile(fails, '');

        await builder.build();

        const after = await store.read();
        expect(after?.build.state).toBe(BuildState.Failed);
        expect(after?.entries).toEqual([
            { kind: EntryKind.Chapter, number: 1 },
        ]);
        expect(after?.manifestSha).toBe(before?.manifestSha);
    });

    it('takes the sha of the current book.yml when it shows no chapters yet', async () => {
        await writeFile(fails, '');

        await builder.build();

        const snapshot = await store.read();
        expect(snapshot?.manifestSha).toBe(sha256Of(content.manifest));
    });
});

describe('files a crash left behind', () => {
    it('are removed before the next build once they are an hour old', async () => {
        const old = new Date(Date.now() - 2 * HOUR_MS);
        const leftovers = [
            '.book.snapshot.json.1.tmp',
            'search/.a.1.pdf',
            'search/.a.1.pdf.fixing',
            'exports/.2.pdf',
        ];
        for (const name of [...leftovers, 'search/.new.pdf', 'exports/a.pdf']) {
            const file = path.join(output, name);
            await mkdir(path.dirname(file), { recursive: true });
            await writeFile(file, '');
            if (name !== 'search/.new.pdf') await utimes(file, old, old);
        }

        await builder.build();

        const left = await readdir(output, { recursive: true });
        expect(left).not.toEqual(
            expect.arrayContaining([
                expect.stringMatching(/\.(?:tmp|fixing)$/u),
            ]),
        );
        expect(left).toEqual(
            expect.arrayContaining(['search/.new.pdf', 'exports/a.pdf']),
        );
        expect(left).not.toContain('exports/.2.pdf');
    });
});
