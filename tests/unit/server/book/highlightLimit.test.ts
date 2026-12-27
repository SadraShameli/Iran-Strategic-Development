import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import {
    HighlightService,
    TooManyMatchesError,
} from '~/server/book/HighlightService';
import { SnapshotStore } from '~/server/book/SnapshotStore';
import { TypstTool } from '~/server/book/TypstTool';

import { writeExecutable } from './fakeExecutables';

const root = await mkdtemp(path.join(tmpdir(), 'highlight-limit-'));
const output = path.join(root, 'output');
const calls = path.join(root, 'calls.txt');
const version = 'c'.repeat(64);

beforeAll(async () => {
    const book = path.join(output, 'sources', version, 'content', 'book');
    await mkdir(path.join(book, 'part-1'), { recursive: true });
    await Promise.all([
        writeExecutable(
            path.join(root, 'bin'),
            'typst',
            `echo "$1" >> "${calls}"\necho '[]'`,
        ),
        writeFile(path.join(book, 'soil.md'), 'خاک '.repeat(3000)),
        writeFile(
            path.join(book, 'part-1', 'water.md'),
            `${'خاک '.repeat(2000)}آب`,
        ),
        writeFile(calls, ''),
    ]);
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

function highlight(query: string, mode = MatchMode.Substring) {
    return new HighlightService(
        new BookWorkspace(root, output),
        new SnapshotStore(output),
        new TypstTool(path.join(root, 'bin')),
    ).highlight({ mode, query, version }, new AbortController().signal);
}

describe('HighlightService and searches that match almost everything', () => {
    it('highlights a search with exactly 5,000 matches', async () => {
        await expect(highlight('خاک')).resolves.toMatchObject({ hits: [] });
    });

    it('refuses more than 5,000 matches in all chapters together, before Typst starts', async () => {
        await writeFile(calls, '');
        await writeFile(
            path.join(output, 'sources', version, 'content/book/seeds.md'),
            'خاک',
        );

        await expect(highlight('خاک')).rejects.toBeInstanceOf(
            TooManyMatchesError,
        );
        await expect(highlight('خ', MatchMode.WholeWord)).rejects.toThrow(
            'more than 5000 matches',
        );
        await expect(readFile(calls, 'utf8')).resolves.toBe('');
        await expect(highlight('آب')).resolves.toMatchObject({ hits: [] });
    });
});
