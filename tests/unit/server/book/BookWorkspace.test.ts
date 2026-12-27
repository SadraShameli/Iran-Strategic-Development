import {
    mkdir,
    mkdtemp,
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
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { BookWorkspace } from '~/server/book/BookWorkspace';
import { projectRoot } from '~/server/book/projectRoot';

const temporary = await mkdtemp(path.join(tmpdir(), 'book-workspace-'));
const base = await realpath(temporary);
const root = path.join(base, 'project');
const output = path.join(base, 'output');

beforeEach(async () => {
    vi.stubEnv('BOOK_ROOT', root);
    vi.stubEnv('BOOK_OUTPUT_DIRECTORY', output);
    await rm(root, { force: true, recursive: true });
    await Promise.all([
        mkdir(path.join(root, 'typst'), { recursive: true }),
        mkdir(path.join(root, 'fonts'), { recursive: true }),
    ]);
    await Promise.all([
        writeFile(path.join(root, 'typst', 'book.typ'), '= باغ\n'),
        writeFile(path.join(root, 'fonts', 'Garden.ttf'), 'font'),
    ]);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

afterAll(async () => {
    await rm(base, { force: true, recursive: true });
});

function fontPathsOf(workspace: BookWorkspace): readonly string[] {
    return workspace.typstProject('/draft').fontPaths;
}

describe('BookWorkspace.open', () => {
    it('takes the templates from the project by default and from BOOK_ROOT when it is set', async () => {
        expect(fontPathsOf(await BookWorkspace.open())).toEqual([
            path.join(root, 'fonts'),
        ]);

        vi.stubEnv('BOOK_ROOT', '');
        expect(fontPathsOf(await BookWorkspace.open())).toEqual([
            path.join(await projectRoot(), 'fonts'),
        ]);
    });

    it('works with absolute, normalized folders and creates the output folder', async () => {
        vi.stubEnv('BOOK_ROOT', path.relative(process.cwd(), root));
        vi.stubEnv(
            'BOOK_OUTPUT_DIRECTORY',
            `${path.relative(process.cwd(), path.join(output, 'deep'))}${path.sep}`,
        );

        const workspace = await BookWorkspace.open();

        expect(fontPathsOf(workspace)).toEqual([path.join(root, 'fonts')]);
        expect(workspace.outputDirectory).toBe(path.join(output, 'deep'));
        await expect(realpath(workspace.outputDirectory)).resolves.toBe(
            workspace.outputDirectory,
        );
    });
});

describe('BookWorkspace', () => {
    it('typesets a folder with its own copy of the templates and only the book fonts', async () => {
        const workspace = new BookWorkspace(root, output);
        const draft = path.join(base, 'draft');

        await workspace.copyTemplates(draft);

        expect(workspace.typstProject(draft)).toEqual({
            fontPaths: [path.join(root, 'fonts')],
            input: path.join(draft, 'typst', 'book.typ'),
            root: draft,
        });
        await expect(
            readFile(path.join(draft, 'typst', 'book.typ'), 'utf8'),
        ).resolves.toBe('= باغ\n');
    });

    it('gives the design a new sha when a template or a font changes', async () => {
        const workspace = new BookWorkspace(root, output);
        const first = await workspace.designSha();
        await expect(workspace.designSha()).resolves.toBe(first);

        await writeFile(path.join(root, 'typst', '.DS_Store'), 'hidden');
        await expect(workspace.designSha()).resolves.toBe(first);

        await writeFile(path.join(root, 'typst', 'book.typ'), '= بام\n');
        const redesigned = await workspace.designSha();
        await writeFile(path.join(root, 'fonts', 'Garden.ttf'), 'new font');

        expect(redesigned).not.toBe(first);
        await expect(workspace.designSha()).resolves.not.toBe(redesigned);
    });
});
