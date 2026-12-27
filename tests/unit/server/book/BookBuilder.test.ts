import {
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    realpath,
    rm,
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

import { Severity } from '~/lib/book/checks/Check';
import { BuildState } from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';
import { sha256Of } from '~/server/book/atomicFiles';
import { BookBuilder } from '~/server/book/BookBuilder';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { ContentStore } from '~/server/book/ContentStore';
import type { Manuscript } from '~/server/book/Manuscript';
import { PdfReader } from '~/server/book/PdfReader';
import { SnapshotBuilder } from '~/server/book/SnapshotBuilder';
import { SnapshotStore } from '~/server/book/SnapshotStore';
import { TypstTool } from '~/server/book/TypstTool';

import { writeExecutable } from './fakeExecutables';
import { manuscriptOf } from './manuscriptFixtures';

const MANIFEST = 'title: باغ\ncontents:\n    - soil.md\n';
const temporary = await mkdtemp(path.join(tmpdir(), 'book-builder-'));
const root = await realpath(temporary);
const project = path.join(root, 'project');
const bin = path.join(root, 'bin');
const output = path.join(root, 'output');
const calls = path.join(root, 'calls.txt');
const store = new SnapshotStore(output);

const TYPST = `echo "$1" >> "${calls}"
if [ -f "${root}/fails" ]; then echo "$PWD/content/book/soil.md:3:1: error: boom" >&2; exit 1; fi
if [ -f "${root}/fails-silently" ]; then exit 2; fi
echo "typst/book.typ:1:1: warning: unknown font family: x" >&2
for output; do :; done
cat content/book/soil.md > "$output"`;

class FixedContent extends ContentStore {
    current: Manuscript = manuscriptOf(MANIFEST, { 'soil.md': '# خاک\n' });

    override manuscript(): Promise<Manuscript> {
        return Promise.resolve(this.current);
    }

    override async shas(): Promise<Map<string, string>> {
        const files = ['book.yml', 'soil.md'];
        const texts = [MANIFEST, '# خاک\n'];
        return new Map(
            files.map((file, index) => [
                `content/book/${file}`,
                sha256Of(texts[index] ?? ''),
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

function builderFor() {
    const content = new FixedContent();
    return {
        builder: new BookBuilder(
            new BookWorkspace(project, output),
            store,
            content,
            new TypstTool(bin),
            new SnapshotBuilder(store, new OnePageReader()),
        ),
        content,
    };
}

async function look(): Promise<void> {
    const builder = await BookBuilder.open();
    await builder.hasTriedCurrentText();
}

async function typstCalls(): Promise<string[]> {
    const text = await readFile(calls, 'utf8');
    return text.split('\n').filter(Boolean);
}

beforeAll(async () => {
    await writeExecutable(bin, 'typst', TYPST);
    await Promise.all([
        mkdir(path.join(project, 'typst'), { recursive: true }),
        mkdir(path.join(project, 'fonts'), { recursive: true }),
    ]);
});

beforeEach(async () => {
    vi.stubGlobal('bookFailedAttempt', undefined);
    await Promise.all([
        rm(output, { force: true, recursive: true }),
        rm(path.join(root, 'fails'), { force: true }),
        rm(path.join(root, 'fails-silently'), { force: true }),
        writeFile(path.join(project, 'typst', 'book.typ'), '= باغ\n'),
        writeFile(calls, ''),
    ]);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('BookBuilder.build', () => {
    it('typesets the book from the database next to the templates and keeps its warnings', async () => {
        const { builder } = builderFor();

        const build = await builder.build();

        const version = sha256Of('# خاک\n');
        expect(build).toMatchObject({
            diagnostics: [
                {
                    file: 'typst/book.typ',
                    message: 'unknown font family: x',
                    severity: Severity.Warning,
                },
            ],
            state: BuildState.Succeeded,
        });
        await expect(store.read()).resolves.toMatchObject({ build, version });
        const source = path.join(output, 'sources', version);
        await expect(
            readFile(path.join(source, 'typst', 'book.typ'), 'utf8'),
        ).resolves.toBe('= باغ\n');
        await expect(
            readFile(path.join(source, 'content', 'book', 'soil.md'), 'utf8'),
        ).resolves.toBe('# خاک\n');
        await expect(readdir(path.join(output, 'drafts'))).resolves.toEqual([]);
    });

    it('does not typeset the same text and design twice', async () => {
        const { builder } = builderFor();

        const first = await builder.build();

        await expect(builder.build()).resolves.toEqual(first);
        await expect(typstCalls()).resolves.toHaveLength(1);
    });

    it('builds again when a text, the design or a stored file changed', async () => {
        const { builder, content } = builderFor();
        await builder.build();

        content.current = manuscriptOf(MANIFEST, { 'soil.md': '# خاک برگ\n' });
        await builder.build();
        await writeFile(path.join(project, 'typst', 'book.typ'), '= بام\n');
        await builder.build();
        await rm(path.join(output, 'versions'), { recursive: true });
        await builder.build();

        await expect(typstCalls()).resolves.toHaveLength(4);
    });

    it('records where Typst failed, relative to the book, and keeps the last good PDF', async () => {
        const { builder, content } = builderFor();
        await builder.build();
        await writeFile(path.join(root, 'fails'), '');
        content.current = manuscriptOf(MANIFEST, { 'soil.md': '#boom\n' });

        const build = await builder.build();

        expect(build).toMatchObject({
            diagnostics: [
                {
                    line: 3,
                    message: 'boom',
                    severity: Severity.Error,
                },
            ],
            state: BuildState.Failed,
        });
        expect(build.diagnostics[0]?.file).toBe('content/book/soil.md');
        await expect(store.read()).resolves.toMatchObject({
            build,
            version: sha256Of('# خاک\n'),
        });
        await expect(readdir(path.join(output, 'drafts'))).resolves.toEqual([]);
    });

    it('tries a failed text again when it is asked to', async () => {
        const { builder } = builderFor();
        await writeFile(path.join(root, 'fails'), '');
        const failed = await builder.build();
        await rm(path.join(root, 'fails'));

        const build = await builder.build();

        expect(build.state).toBe(BuildState.Succeeded);
        expect(Date.parse(build.finishedAt)).toBeGreaterThanOrEqual(
            Date.parse(failed.finishedAt),
        );
        await expect(store.read()).resolves.toMatchObject({
            build: { state: BuildState.Succeeded },
            builtAt: build.finishedAt,
        });
    });

    it('reports an exit without a word from Typst', async () => {
        await writeFile(path.join(root, 'fails-silently'), '');

        await expect(builderFor().builder.build()).resolves.toMatchObject({
            diagnostics: [
                {
                    message: 'typst exited with code 2',
                    severity: Severity.Error,
                },
            ],
            state: BuildState.Failed,
        });
    });

    it('fails without calling Typst when book.yml cannot be read', async () => {
        const { builder, content } = builderFor();
        content.current = manuscriptOf('title: [\n');

        const build = await builder.build();

        expect(build.state).toBe(BuildState.Failed);
        expect(build.diagnostics[0]?.file).toBe('content/book/book.yml');
        await expect(typstCalls()).resolves.toEqual([]);
    });

    it('records an unexpected error, such as a missing Typst, as a failed build', async () => {
        const builder = new BookBuilder(
            new BookWorkspace(project, output),
            store,
            new FixedContent(),
            new TypstTool(path.join(root, 'nowhere')),
        );

        await expect(builder.build()).resolves.toMatchObject({
            diagnostics: [
                {
                    message:
                        'typst not found. Install it with: brew install typst',
                },
            ],
            state: BuildState.Failed,
        });
    });
});

describe('BookBuilder.hasTriedCurrentText', () => {
    it('is true once the text was built, also when that build failed', async () => {
        const { builder } = builderFor();
        await expect(builder.hasTriedCurrentText()).resolves.toBe(false);

        await writeFile(path.join(root, 'fails'), '');
        await builder.build();

        await expect(builder.hasTriedCurrentText()).resolves.toBe(true);
    });

    it('is false when the PDF of the text was lost', async () => {
        const { builder } = builderFor();
        await builder.build();
        await expect(builder.hasTriedCurrentText()).resolves.toBe(true);

        await rm(path.join(output, 'versions'), { recursive: true });

        await expect(builder.hasTriedCurrentText()).resolves.toBe(false);
    });
});

describe('BookBuilder.open', () => {
    beforeEach(() => {
        vi.stubEnv('BOOK_ROOT', project);
        vi.stubEnv('BOOK_OUTPUT_DIRECTORY', output);
        vi.spyOn(ContentStore.prototype, 'shas').mockResolvedValue(new Map());
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
    });

    it('reads the built book once for all looks, and again after a build', async () => {
        const { builder } = builderFor();
        await builder.build();
        const read = vi.spyOn(bookSnapshotSchema, 'safeParse');

        await look();
        await look();
        await look();
        expect(read).toHaveBeenCalledOnce();

        await store.writeBuild(
            {
                diagnostics: [],
                durationMs: 1,
                finishedAt: '2026-10-10T08:00:00.000Z',
                state: BuildState.Failed,
            },
            { title: 'باغ' },
        );
        read.mockClear();
        await look();
        await look();
        expect(read).toHaveBeenCalledOnce();
    });
});
