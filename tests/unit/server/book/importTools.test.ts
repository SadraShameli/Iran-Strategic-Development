import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sha256File, writeFileAtomic } from '~/server/book/atomicFiles';
import { BsdtarTool } from '~/server/book/BsdtarTool';
import { MarkdownCache } from '~/server/book/MarkdownCache';
import {
    type DocxToMarkdown,
    PandocMarkdown,
} from '~/server/book/PandocMarkdown';
import { projectRoot } from '~/server/book/projectRoot';

import { writeExecutable } from './fakeExecutables';

const root = await mkdtemp(path.join(tmpdir(), 'import-tools-'));

class CountingConverter implements DocxToMarkdown {
    calls = 0;

    constructor(private readonly version = 'v1') {}

    async fingerprint(): Promise<string> {
        return this.version;
    }

    async toMarkdown(docxPath: string): Promise<string> {
        this.calls++;
        return `# ${path.basename(docxPath)}\n`;
    }
}

function fakePandoc(version: string, output: string): string {
    return [
        `if [ "$1" = "--version" ]; then echo "pandoc ${version}"; exit 0; fi`,
        output,
    ].join('\n');
}

beforeAll(async () => {
    await writeExecutable(
        path.join(root, 'bin'),
        'bsdtar',
        String.raw`printf '%s\n' "$@" > "$4/arguments.txt"`,
    );
    await writeExecutable(
        path.join(root, 'bin'),
        'pandoc',
        fakePandoc('3.12.1', String.raw`printf '%s\n' "$@"`),
    );
    await writeExecutable(
        path.join(root, 'newer'),
        'pandoc',
        fakePandoc('3.13.0', String.raw`printf '%s\n' "$@"`),
    );
    await writeExecutable(
        path.join(root, 'tables'),
        'pandoc',
        fakePandoc('3.12.1', String.raw`printf 'text\n\n[TABLE]\n'`),
    );
    await writeExecutable(
        path.join(root, 'broken'),
        'pandoc',
        'echo "pandoc: Unknown input format" >&2\nexit 21',
    );
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('BsdtarTool', () => {
    it('extracts a zip with bsdtar into the given folder', async () => {
        const bsdtar = new BsdtarTool(path.join(root, 'bin'));
        const target = await mkdtemp(path.join(root, 'extracted-'));

        await bsdtar.extract('/downloads/drive.zip', target);

        await expect(
            readFile(path.join(target, 'arguments.txt'), 'utf8'),
        ).resolves.toBe(`-xf\n/downloads/drive.zip\n-C\n${target}\n`);
    });

    it('refuses relative paths so they can never be read as options', async () => {
        const bsdtar = new BsdtarTool(path.join(root, 'bin'));

        await expect(bsdtar.extract('-rf.zip', '/tmp/x')).rejects.toThrow(
            /absolute path/,
        );
        await expect(bsdtar.extract('/a.zip', 'x')).rejects.toThrow(
            /absolute path/,
        );
    });

    it.runIf(process.platform === 'darwin')(
        'uses the bsdtar that ships with macOS and never suggests a Homebrew keg (needs macOS)',
        async () => {
            const bsdtar = new BsdtarTool('');

            await expect(bsdtar.find()).resolves.toBe('/usr/bin/bsdtar');
            expect(bsdtar.installCommand).not.toContain('brew');
        },
    );
});

describe('PandocMarkdown', () => {
    it('converts a .docx to GitHub Markdown without raw HTML or wrapping, through the table filter', async () => {
        const pandoc = new PandocMarkdown(path.join(root, 'bin'));

        const filter = path.join(
            await projectRoot(),
            'src',
            'server',
            'book',
            'pandoc',
            'flatten-table-cells.lua',
        );

        await expect(pandoc.toMarkdown('/exports/ خوشه ۱.docx')).resolves.toBe(
            [
                '-f',
                'docx',
                '-t',
                'gfm-raw_html',
                '--wrap=none',
                '--lua-filter',
                filter,
                '/exports/ خوشه ۱.docx',
                '',
            ].join('\n'),
        );
        expect(existsSync(filter)).toBe(true);
    });

    it('refuses a relative path so it can never be read as an option', async () => {
        const pandoc = new PandocMarkdown(path.join(root, 'bin'));

        await expect(pandoc.toMarkdown('-x.docx')).rejects.toThrow(
            /absolute path/,
        );
    });

    it('fails loudly when a table still cannot be written as Markdown', async () => {
        const pandoc = new PandocMarkdown(path.join(root, 'tables'));

        await expect(pandoc.toMarkdown('/exports/فنلاند.docx')).rejects.toThrow(
            /table in فنلاند\.docx/u,
        );
    });

    it('reports a failed conversion', async () => {
        const pandoc = new PandocMarkdown(path.join(root, 'broken'));

        await expect(pandoc.toMarkdown('/exports/a.docx')).rejects.toThrow(
            /Unknown input format/,
        );
    });

    it('fingerprints the pandoc version, the arguments and the filter', async () => {
        const current = new PandocMarkdown(path.join(root, 'bin'));
        const newer = new PandocMarkdown(path.join(root, 'newer'));

        const fingerprint = await current.fingerprint();

        expect(fingerprint).toMatch(/^[0-9a-f]{64}$/u);
        await expect(
            new PandocMarkdown(path.join(root, 'bin')).fingerprint(),
        ).resolves.toBe(fingerprint);
        await expect(newer.fingerprint()).resolves.not.toBe(fingerprint);
    });
});

describe('MarkdownCache', () => {
    it('converts a document once and serves it from the cache afterwards', async () => {
        const directory = path.join(root, 'cache-hit');
        const converter = new CountingConverter();
        const cache = new MarkdownCache(converter, directory);

        const first = await cache.markdownFor('/x/a.docx', 'f'.repeat(64), {
            isReadOnly: false,
        });
        const second = await cache.markdownFor('/y/b.docx', 'f'.repeat(64), {
            isReadOnly: false,
        });

        expect(first).toEqual({ isCached: false, markdown: '# a.docx\n' });
        expect(second).toEqual({ isCached: true, markdown: '# a.docx\n' });
        expect(converter.calls).toBe(1);
        const files = await readdir(directory);
        expect(files).toHaveLength(1);
        expect(files[0]).toMatch(/^[0-9a-f]{64}\.md$/u);
    });

    it('converts again when the converter changes, even for the same document', async () => {
        const directory = path.join(root, 'cache-versions');
        const older = new CountingConverter('v1');
        const newer = new CountingConverter('v2');

        await new MarkdownCache(older, directory).markdownFor(
            '/x/a.docx',
            'e'.repeat(64),
            { isReadOnly: false },
        );
        const again = await new MarkdownCache(newer, directory).markdownFor(
            '/x/a.docx',
            'e'.repeat(64),
            { isReadOnly: false },
        );

        expect(again.isCached).toBe(false);
        expect(newer.calls).toBe(1);
        await expect(readdir(directory)).resolves.toHaveLength(2);
    });

    it('converts without writing anything when it may only read', async () => {
        const directory = path.join(root, 'read-only');
        const cache = new MarkdownCache(new CountingConverter(), directory);

        await expect(
            cache.markdownFor('/x/a.docx', 'd'.repeat(64), {
                isReadOnly: true,
            }),
        ).resolves.toEqual({ isCached: false, markdown: '# a.docx\n' });
        await expect(readdir(directory)).rejects.toThrow(/ENOENT/);
    });
});

describe('sha256File', () => {
    it('hashes a file by streaming it', async () => {
        const file = path.join(root, 'hashed.bin');
        const content = Buffer.from('کتاب '.repeat(200_000));
        await writeFile(file, content);

        await expect(sha256File(file)).resolves.toBe(
            createHash('sha256').update(content).digest('hex'),
        );
    });
});

describe('writeFileAtomic', () => {
    it('creates missing folders, replaces the file whole and leaves no temporary file', async () => {
        const file = path.join(root, 'atomic', 'deep', 'file.md');

        await writeFileAtomic(file, 'نسخه یک');
        await writeFileAtomic(file, 'نسخه دو');

        await expect(readFile(file, 'utf8')).resolves.toBe('نسخه دو');
        await expect(readdir(path.dirname(file))).resolves.toEqual(['file.md']);
    });

    it('removes its temporary file when the write fails', async () => {
        const folder = path.join(root, 'atomic-failure');
        const blocked = path.join(folder, 'taken.md');
        await mkdir(path.join(blocked, 'inside'), { recursive: true });

        await expect(writeFileAtomic(blocked, 'متن')).rejects.toThrow();
        await expect(readdir(folder)).resolves.toEqual(['taken.md']);
    });
});
