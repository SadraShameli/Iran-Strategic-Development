import { mkdir, mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { TypstTool } from '~/server/book/TypstTool';
import { TypstTurns } from '~/server/book/TypstTurns';

import { writeExecutable } from './fakeExecutables';

const temporary = await mkdtemp(path.join(tmpdir(), 'typst-commands-'));
const root = await realpath(temporary);
const book = path.join(root, 'book');
const fonts = path.join(book, 'fonts');
const input = path.join(book, 'typst', 'book.typ');
const output = path.join(book, 'dist', 'book.pdf');
const bin = path.join(root, 'bin');
const record = path.join(root, 'args.txt');

beforeAll(async () => {
    await mkdir(book);
    await writeExecutable(
        bin,
        'typst',
        [
            String.raw`printf '%s\n' "$@" > "${record}"`,
            `pwd -P > "${root}/folder.txt"`,
            `if [ "$1" = "eval" ]; then echo '[[3, 120.5]]'; fi`,
            `if [ "$1" = "compile" ]; then echo "typst/book.typ:1:1: warning: unknown font family: x" >&2; fi`,
        ].join('\n'),
    );
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

const OPTIONS = {
    fontPaths: [fonts],
    input,
    inputs: { highlight: 'آموزش' },
    root: book,
};

async function recordedArguments(): Promise<string[]> {
    const text = await readFile(record, 'utf8');
    return text.trimEnd().split('\n');
}

describe('TypstTool.compile', () => {
    it('compiles with the project root, the book fonts only and short diagnostics', async () => {
        const result = await new TypstTool(bin).compile({
            ...OPTIONS,
            output,
        });

        expect(result.exitCode).toBe(0);
        expect(result.stderr).toContain('warning: unknown font family');
        await expect(recordedArguments()).resolves.toEqual([
            'compile',
            '--root',
            book,
            '--font-path',
            fonts,
            '--ignore-system-fonts',
            '--creation-timestamp',
            '0',
            '--diagnostic-format',
            'short',
            '--input',
            'highlight=آموزش',
            input,
            output,
        ]);
    });

    it('exports only the requested pages when asked', async () => {
        const chapter = path.join(book, 'dist', 'book-ch07.pdf');
        await new TypstTool(bin).compile({
            fontPaths: [],
            input,
            output: chapter,
            pages: '40-77',
            root: book,
        });

        const recorded = await recordedArguments();

        expect(recorded).toContain('--pages');
        expect(recorded.slice(-4)).toEqual([
            '--pages',
            '40-77',
            input,
            chapter,
        ]);
    });
});

describe('TypstTool and the folder it runs in', () => {
    it('runs inside the folder it typesets, so another folder never matters', async () => {
        await new TypstTool(bin).compile({ ...OPTIONS, output });

        await expect(
            readFile(path.join(root, 'folder.txt'), 'utf8'),
        ).resolves.toBe(`${book}\n`);
    });
});

describe('TypstTool and turns', () => {
    it('waits for its turn and is not started when the request ends first', async () => {
        const typst = new TypstTool(bin);
        const { promise, resolve } = Promise.withResolvers<null>();
        const busy = TypstTurns.shared().take({}, () => promise);
        const controller = new AbortController();
        await rm(record, { force: true });
        const waiting = [
            typst.compile({ ...OPTIONS, output, signal: controller.signal }),
            typst.eval('query(x)', { ...OPTIONS, signal: controller.signal }),
        ];
        controller.abort();
        resolve(null);
        await busy;

        const outcomes = await Promise.allSettled(waiting);

        expect(outcomes.map(({ status }) => status)).toEqual([
            'rejected',
            'rejected',
        ]);
        await expect(recordedArguments()).rejects.toThrow('ENOENT');
    });
});

describe('TypstTool creation time', () => {
    it('stamps every PDF with the same creation time, so the same sources give the same PDF', async () => {
        process.env.SOURCE_DATE_EPOCH = '1767225600';
        try {
            await new TypstTool(bin).compile({
                ...OPTIONS,
                output,
            });
        } finally {
            delete process.env.SOURCE_DATE_EPOCH;
        }

        const recorded = await recordedArguments();

        expect(
            recorded.slice(recorded.indexOf('--creation-timestamp'), -2),
        ).toContain('1767225600');
    });

    it('ignores a SOURCE_DATE_EPOCH that is not a whole number of seconds', async () => {
        process.env.SOURCE_DATE_EPOCH = 'yesterday';
        try {
            await new TypstTool(bin).compile({
                ...OPTIONS,
                output,
            });
        } finally {
            delete process.env.SOURCE_DATE_EPOCH;
        }

        const recorded = await recordedArguments();
        const stamp = recorded[recorded.indexOf('--creation-timestamp') + 1];

        expect(stamp).toMatch(/^\d+$/u);
        expect(recorded).not.toContain('yesterday');
    });
});

describe('TypstTool.eval', () => {
    it('answers null when Typst prints something that is not JSON', async () => {
        const broken = path.join(root, 'broken');
        await writeExecutable(broken, 'typst', 'echo "not json"');

        await expect(
            new TypstTool(broken).eval('query(x)', OPTIONS),
        ).resolves.toBeNull();
    });

    it('evaluates an expression in the context of the book and returns JSON', async () => {
        await expect(
            new TypstTool(bin).eval('query(highlight)', OPTIONS),
        ).resolves.toEqual([[3, 120.5]]);
        await expect(recordedArguments()).resolves.toEqual([
            'eval',
            'query(highlight)',
            '--in',
            input,
            '--root',
            book,
            '--font-path',
            fonts,
            '--ignore-system-fonts',
            '--creation-timestamp',
            '0',
            '--diagnostic-format',
            'short',
            '--input',
            'highlight=آموزش',
            '--format',
            'json',
        ]);
    });
});
