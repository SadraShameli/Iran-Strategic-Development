import path from 'node:path';

import { runCommand } from 'citty';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { findFlagFault } from '~/cli/base/flag-fault';
import { ImportCommand } from '~/cli/commands/corpus/import/command';
import { FileChange } from '~/lib/book/corpus/researchArchive';
import type {
    ImportRequest,
    ImportResult,
    ResearchImporter,
} from '~/server/book/ResearchImporter';

const RESULT: ImportResult = {
    cached: 1,
    documents: 2,
    plan: {
        changes: [
            { change: FileChange.Update, path: 'clusters/c01' },
            { change: FileChange.Delete, path: 'clusters/c99' },
            { change: FileChange.Create, path: 'rc/p16-rc01' },
        ],
        unchanged: 1,
    },
    removedBlocks: 5,
};

class FakeImporter implements Pick<ResearchImporter, 'run'> {
    readonly requests: ImportRequest[] = [];

    constructor(private readonly failure: Error | null = null) {}

    async run(
        request: ImportRequest,
        onProgress?: (done: number, total: number) => void,
    ): Promise<ImportResult> {
        this.requests.push(request);
        if (this.failure !== null) throw this.failure;
        onProgress?.(2, 2);
        return RESULT;
    }
}

function importCommand(importer: FakeImporter) {
    return new ImportCommand(() => Promise.resolve(importer)).toCommand();
}

const stdout: string[] = [];
const stderr: string[] = [];

beforeEach(() => {
    process.exitCode = 0;
    stdout.length = 0;
    stderr.length = 0;
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
        stdout.push(String(chunk));
        return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
        stderr.push(String(chunk));
        return true;
    });
});

afterEach(() => {
    process.exitCode = 0;
    vi.restoreAllMocks();
});

describe('corpus import', () => {
    it('imports every given folder and zip download into the archive and lists the changes', async () => {
        const importer = new FakeImporter();

        await runCommand(importCommand(importer), {
            rawArgs: ['/exports/a', 'downloads/b.zip'],
        });

        expect(process.exitCode).toBe(0);
        expect(importer.requests).toEqual([
            {
                canReplace: false,
                inputs: ['/exports/a', path.resolve('downloads/b.zip')],
                isDryRun: false,
            },
        ]);
        const printed = stdout.join('');
        expect(printed).toContain('1 new, 1 changed, 1 removed, 1 unchanged');
        expect(printed).toContain('+ rc/p16-rc01');
        expect(printed).toContain('- clusters/c99');
        expect(printed).toContain('Imported into the database in ');
    });

    it('only plans on a dry run', async () => {
        const importer = new FakeImporter();

        await runCommand(importCommand(importer), {
            rawArgs: ['/exports/a', '--dry-run'],
        });

        expect(importer.requests[0]).toEqual({
            canReplace: false,
            inputs: ['/exports/a'],
            isDryRun: true,
        });
        expect(stdout.join('')).toContain('nothing was written');
    });

    it('allows deleting research files only with --yes', async () => {
        const importer = new FakeImporter();

        await runCommand(importCommand(importer), {
            rawArgs: ['/exports/a', '--yes'],
        });

        expect(importer.requests[0]?.canReplace).toBe(true);
    });

    it('passes on the file with known titles, which is no input itself', async () => {
        const importer = new FakeImporter();

        await runCommand(importCommand(importer), {
            rawArgs: ['--titles', 'my/titles.json', '/exports/a'],
        });

        expect(importer.requests[0]).toEqual({
            canReplace: false,
            inputs: ['/exports/a'],
            isDryRun: false,
            titles: path.resolve('my/titles.json'),
        });
    });

    it('fails with exit code 1 when no input is given', async () => {
        const importer = new FakeImporter();

        await runCommand(importCommand(importer), {
            rawArgs: ['--dry-run'],
        });

        expect(process.exitCode).toBe(1);
        expect(stderr.join('')).toContain('export folder or .zip');
        expect(importer.requests).toEqual([]);
    });

    it('fails with exit code 1 and the reason when the import fails', async () => {
        const importer = new FakeImporter(
            new Error('/exports/x does not exist'),
        );

        await runCommand(importCommand(importer), {
            rawArgs: ['/exports/x'],
        });

        expect(process.exitCode).toBe(1);
        expect(stderr.join('')).toContain('/exports/x does not exist');
    });

    it('is reachable from the root command with its flags', async () => {
        const { main } = await import('~/cli/index');

        await expect(
            findFlagFault(
                ['corpus', 'import', './export', '--dry-run', '--yes'],
                main,
                'cli',
            ),
        ).resolves.toBeNull();
        await expect(
            findFlagFault(
                ['corpus', 'import', './export', '--dryrun'],
                main,
                'cli',
            ),
        ).resolves.toContain('Unknown flag --dryrun');
    });
});
