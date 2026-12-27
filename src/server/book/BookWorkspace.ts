import { cp, mkdir, readdir, readFile, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import 'server-only';

import type { TypstProjectOptions } from '~/server/book/TypstTool';

import { compareText } from '~/lib/book/compareText';
import { readTextIfPresent, sha256Of } from '~/server/book/atomicFiles';
import { projectRoot } from '~/server/book/projectRoot';

const DEFAULT_OUTPUT = 'iran-strategic-development';
const TEMPLATES_FOLDER = 'typst';
const FONTS_FOLDER = 'fonts';
const BOOK_ENTRY = 'book.typ';
const PROGRAM_ID = ['.next', 'BUILD_ID'];

export class BookWorkspace {
    static async open(): Promise<BookWorkspace> {
        const root = folderFrom(process.env.BOOK_ROOT) ?? (await projectRoot());
        const output =
            folderFrom(process.env.BOOK_OUTPUT_DIRECTORY) ??
            path.join(tmpdir(), DEFAULT_OUTPUT);
        await mkdir(output, { recursive: true });
        return new BookWorkspace(
            root,
            await realpath(/* turbopackIgnore: true */ output),
        );
    }

    constructor(
        private readonly root: string,
        readonly outputDirectory: string,
    ) {}

    async copyTemplates(folder: string): Promise<void> {
        await cp(
            path.join(this.root, TEMPLATES_FOLDER),
            path.join(folder, TEMPLATES_FOLDER),
            { recursive: true },
        );
    }

    async designSha(): Promise<string> {
        const [program, templates, fonts] = await Promise.all([
            readTextIfPresent(path.join(this.root, ...PROGRAM_ID)),
            describeFiles(path.join(this.root, TEMPLATES_FOLDER), (file) =>
                readFile(file, 'utf8'),
            ),
            describeFiles(path.join(this.root, FONTS_FOLDER), async (file) => {
                const { size } = await stat(file);
                return String(size);
            }),
        ]);
        return sha256Of(JSON.stringify([program, templates, fonts]));
    }

    typstProject(folder: string): TypstProjectOptions {
        return {
            fontPaths: [path.join(this.root, FONTS_FOLDER)],
            input: path.join(folder, TEMPLATES_FOLDER, BOOK_ENTRY),
            root: folder,
        };
    }
}

async function describeFiles(
    folder: string,
    describe: (file: string) => Promise<string>,
): Promise<(readonly [string, string])[]> {
    const names = await readdir(folder);
    return Promise.all(
        names
            .filter((name) => !name.startsWith('.'))
            .toSorted(compareText)
            .map(
                async (name) =>
                    [name, await describe(path.join(folder, name))] as const,
            ),
    );
}

function folderFrom(setting: string | undefined): null | string {
    return setting === undefined || setting === ''
        ? null
        : path.resolve(setting);
}
