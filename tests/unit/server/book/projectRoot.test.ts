import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { findProjectRoot, projectRoot } from '~/server/book/projectRoot';

const root = await mkdtemp(path.join(tmpdir(), 'project-root-'));

beforeAll(async () => {
    await writeFile(path.join(root, 'package.json'), '{}');
    await mkdir(path.join(root, 'src', 'server', 'book'), { recursive: true });
    await mkdir(path.join(root, 'nested', 'deeper'), { recursive: true });
    await writeFile(path.join(root, 'nested', 'package.json'), '{}');
    await mkdir(path.join(root, 'checkout', '.git'), { recursive: true });
    await mkdir(path.join(root, 'checkout', 'src'), { recursive: true });
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

describe('findProjectRoot', () => {
    it('walks up to the nearest folder with a package.json', async () => {
        await expect(
            findProjectRoot(path.join(root, 'src', 'server', 'book')),
        ).resolves.toBe(root);
        await expect(
            findProjectRoot(path.join(root, 'nested', 'deeper')),
        ).resolves.toBe(path.join(root, 'nested'));
    });

    it('also stops at a git checkout', async () => {
        await expect(
            findProjectRoot(path.join(root, 'checkout', 'src')),
        ).resolves.toBe(path.join(root, 'checkout'));
    });

    it('fails when no project is found', async () => {
        await expect(findProjectRoot('/')).rejects.toThrow(
            'No package.json or .git found above /',
        );
    });
});

describe('projectRoot', () => {
    it('is the repository root, found from the module and not from the working directory', async () => {
        const repository = path.join(
            path.dirname(fileURLToPath(import.meta.url)),
            '..',
            '..',
            '..',
            '..',
        );

        await expect(projectRoot()).resolves.toBe(repository);
    });

    it('looks the root up only once', () => {
        expect(projectRoot()).toBe(projectRoot());
    });
});
