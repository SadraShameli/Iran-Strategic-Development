import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import playwrightConfig from '../../playwright.config';
import vitestConfig from '../../vitest.config';

const SCRIPTS = ['test', 'test:integration', 'test:e2e'];
const PROJECT = /--project (?<name>\S+)/gu;

const packageSchema = z.object({ scripts: z.record(z.string(), z.string()) });
const vitestSchema = z.object({
    test: z.object({
        projects: z.array(
            z.object({
                test: z.object({
                    include: z.array(z.string()),
                    name: z.string(),
                }),
            }),
        ),
    }),
});
const namesSchema = z
    .union([z.string().transform((name) => [name]), z.array(z.string())])
    .optional();
const playwrightSchema = z.object({
    projects: z.array(
        z.object({
            name: z.string(),
            testIgnore: namesSchema,
            testMatch: namesSchema,
        }),
    ),
    testDir: z.string(),
});

const { projects } = vitestSchema.parse(vitestConfig).test;
const browser = playwrightSchema.parse(playwrightConfig);

function browserProjectsOf(file: string): string[] {
    if (!path.matchesGlob(file, path.join(browser.testDir, '**/*.spec.ts'))) {
        return [];
    }
    const spec = path.basename(file);
    return browser.projects
        .filter(
            ({ testIgnore = [], testMatch = [spec] }) =>
                testMatch.includes(spec) && !testIgnore.includes(spec),
        )
        .map(({ name }) => name);
}

async function readScripts(): Promise<Record<string, string>> {
    const text = await readFile('package.json', 'utf8');
    return packageSchema.parse(JSON.parse(text)).scripts;
}

async function testFiles(): Promise<string[]> {
    const files = await readdir('tests', { recursive: true });
    return files
        .filter((file) => /\.(?:spec|test)\.tsx?$/u.test(file))
        .map((file) => path.join('tests', file));
}

function timesReached(file: string, command = ''): number {
    if (command.includes('playwright test')) {
        return browserProjectsOf(file).length > 0 ? 1 : 0;
    }
    const named = new Set(
        [...command.matchAll(PROJECT)].map(({ groups }) => groups?.name),
    );
    return projects.filter(
        ({ test: { include, name } }) =>
            named.has(name) &&
            include.some((pattern) => path.matchesGlob(file, pattern)),
    ).length;
}

describe('every test file', () => {
    it('is reached by exactly one script, once', async () => {
        const [files, scripts] = await Promise.all([
            testFiles(),
            readScripts(),
        ]);
        const missed = files.filter((file) => {
            const times = SCRIPTS.map((name) =>
                timesReached(file, scripts[name]),
            );
            return times.reduce((sum, count) => sum + count, 0) !== 1;
        });

        expect(files.length).toBeGreaterThan(0);
        expect(missed).toEqual([]);
    });

    it('changes the book in a project of its own or not at all', async () => {
        const files = await testFiles();
        const shared = files.filter((file) => {
            const names = browserProjectsOf(file);
            return names.includes('changing') && names.length > 1;
        });
        const changing = await Promise.all(
            files
                .filter((file) => file.endsWith('.spec.ts'))
                .map(async (file) => {
                    const code = await readFile(file, 'utf8');
                    const doesChange = code.includes('allowBookWrites: true');
                    const isAlone =
                        browserProjectsOf(file).includes('changing');
                    return doesChange === isAlone ? [] : [file];
                }),
        );

        expect(shared).toEqual([]);
        expect(changing.flat()).toEqual([]);
    });
});
