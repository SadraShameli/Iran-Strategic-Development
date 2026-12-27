import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PandocTool } from '~/server/book/PandocTool';
import { TypstTool } from '~/server/book/TypstTool';

import { writeExecutable } from './fakeExecutables';

const root = await mkdtemp(path.join(tmpdir(), 'versioned-tool-'));
const bin = path.join(root, 'bin');

beforeAll(async () => {
    await writeExecutable(bin, 'pandoc', `echo "pandoc 3.12.1"`);
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('VersionedTool', () => {
    it('is named after its tool and knows its Homebrew formula', () => {
        expect(
            [new TypstTool(''), new PandocTool('')].map((tool) => [
                tool.command,
                tool.installCommand,
            ]),
        ).toEqual([
            ['typst', 'brew install typst'],
            ['pandoc', 'brew install pandoc'],
        ]);
    });

    it('tells how to install a missing tool', async () => {
        await expect(
            new TypstTool(path.join(root, 'empty')).resolve(),
        ).rejects.toThrow(
            'typst not found. Install it with: brew install typst',
        );
    });

    it('reads the version of the tool on the PATH, or null when it is missing', async () => {
        await expect(new PandocTool(bin).version()).resolves.toBe('3.12.1');
        await expect(new TypstTool(bin).version()).resolves.toBeNull();
    });
});
