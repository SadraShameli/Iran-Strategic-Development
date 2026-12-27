import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { TypstTool } from '~/server/book/TypstTool';

import { writeExecutable } from './fakeExecutables';

const root = await mkdtemp(path.join(tmpdir(), 'typst-limits-'));
const started = path.join(root, 'started');
const PROJECT = {
    fontPaths: [],
    input: 'book.typ',
    output: 'book.pdf',
    root,
};

beforeAll(async () => {
    await writeExecutable(
        path.join(root, 'slow'),
        'typst',
        `echo started > "${started}"\nexec sleep 30`,
    );
    await writeExecutable(
        path.join(root, 'full'),
        'typst',
        'echo "memory allocation of 64 bytes failed" >&2\nkill -ABRT $$',
    );
    await writeExecutable(path.join(root, 'quick'), 'typst', 'exit 0');
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('TypstTool', () => {
    it('stops a run that takes too long, so the next one gets its turn', async () => {
        const slow = new TypstTool(path.join(root, 'slow'), 200);

        await expect(slow.compile(PROJECT)).rejects.toThrow(
            'typst was stopped after 0.2 seconds',
        );
        await expect(
            new TypstTool(path.join(root, 'quick')).compile(PROJECT),
        ).resolves.toMatchObject({ exitCode: 0 });
    });

    it('stops a running program when nobody waits for it any more', async () => {
        const nobodyWaits = new AbortController();
        const run = new TypstTool(path.join(root, 'slow')).compile({
            ...PROJECT,
            signal: nobodyWaits.signal,
        });
        await vi.waitFor(() => readFile(started));

        nobodyWaits.abort();

        await expect(run).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('says why it stopped by itself', async () => {
        await expect(
            new TypstTool(path.join(root, 'full')).compile(PROJECT),
        ).rejects.toThrow(
            'typst was stopped by SIGABRT: memory allocation of 64 bytes failed',
        );
    });
});
