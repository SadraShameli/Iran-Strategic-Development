import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { BsdtarTool } from '~/server/book/BsdtarTool';
import { PandocTool } from '~/server/book/PandocTool';
import { ToolchainInspector } from '~/server/book/ToolchainInspector';

import { writeExecutable } from './fakeExecutables';

const root = await mkdtemp(path.join(tmpdir(), 'toolchain-inspector-'));
const bin = path.join(root, 'bin');

beforeAll(async () => {
    await writeExecutable(bin, 'pandoc', 'echo "pandoc 3.12.1"');
    await writeExecutable(bin, 'bsdtar', 'exit 0');
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('ToolchainInspector', () => {
    it('finds Pandoc with its version, and bsdtar', async () => {
        await expect(
            new ToolchainInspector(
                new PandocTool(bin),
                new BsdtarTool(bin),
            ).inspect(),
        ).resolves.toEqual({
            bsdtar: path.join(bin, 'bsdtar'),
            pandoc: { path: path.join(bin, 'pandoc'), version: '3.12.1' },
        });
    });

    it('reports what is not there', async () => {
        const pandoc = new PandocTool(path.join(root, 'empty'));
        const bsdtar = new BsdtarTool(bin);
        vi.spyOn(bsdtar, 'find').mockResolvedValue(null);

        await expect(
            new ToolchainInspector(pandoc, bsdtar).inspect(),
        ).resolves.toEqual({
            bsdtar: null,
            pandoc: { path: null, version: null },
        });
    });
});
