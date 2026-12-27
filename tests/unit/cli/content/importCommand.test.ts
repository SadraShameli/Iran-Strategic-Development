import { runCommand } from 'citty';
import path from 'node:path';
import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type * as database from '~/server/db';

import group from '~/cli/commands/content/group';
import { FileChange } from '~/lib/book/corpus/researchArchive';
import {
    ContentImporter,
    type ContentImportResult,
} from '~/server/book/ContentImporter';

const RESULT: ContentImportResult = {
    book: {
        changed: ['content/book/soil.md'],
        files: 2,
        removed: ['content/book/old.md'],
    },
    research: {
        documents: 1,
        plan: {
            changes: [{ change: FileChange.Create, path: 'rc/p01-rc01' }],
            unchanged: 0,
        },
    },
};

const closeDatabase = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.hoisted(() => {
    vi.resetModules();
});

vi.mock('~/server/db', async (importOriginal) => {
    const original = await importOriginal<typeof database>();
    return { ...original, closeDatabase };
});

const run = vi.spyOn(ContentImporter.prototype, 'run');
const outputs = [process.stdout, process.stderr].map((stream) =>
    vi.spyOn(stream, 'write'),
);
const printed: string[] = [];

beforeEach(() => {
    process.exitCode = 0;
    printed.length = 0;
    run.mockReset().mockResolvedValue(RESULT);
    closeDatabase.mockClear();
    for (const output of outputs) {
        output.mockImplementation((chunk) => {
            printed.push(String(chunk));
            return true;
        });
    }
});

afterEach(() => {
    process.exitCode = 0;
    for (const output of outputs) output.mockReset();
});

afterAll(() => {
    vi.doUnmock('~/server/db');
    vi.resetModules();
    vi.restoreAllMocks();
});

describe('content import', () => {
    it('imports the folder, lists the changes and closes the database', async () => {
        await runCommand(group, { rawArgs: ['import', 'my/content'] });

        expect(run).toHaveBeenCalledExactlyOnceWith({
            canOverwrite: false,
            folder: path.resolve('my/content'),
            isDryRun: false,
        });
        const text = printed.join('');
        expect(text).toContain('2 files read, 1 new or changed, 1 removed');
        expect(text).toContain('~ content/book/soil.md');
        expect(text).toContain('- content/book/old.md');
        expect(text).toContain('+ rc/p01-rc01');
        expect(text).toContain('Imported into the database in ');
        expect(closeDatabase).toHaveBeenCalledOnce();
        expect(process.exitCode).toBe(0);
    });

    it('overwrites only with --yes and writes nothing with --dry-run', async () => {
        run.mockResolvedValue({ book: null, research: null });

        await runCommand(group, {
            rawArgs: ['import', '/content', '--yes', '--dry-run'],
        });

        expect(run).toHaveBeenCalledWith({
            canOverwrite: true,
            folder: '/content',
            isDryRun: true,
        });
        expect(printed.join('')).toContain('nothing was written');
    });

    it('fails with the reason and closes the database all the same', async () => {
        run.mockRejectedValue(new Error('/content has no book.yml'));

        await runCommand(group, { rawArgs: ['import', '/content'] });

        expect(process.exitCode).toBe(1);
        expect(printed.join('')).toContain('/content has no book.yml');
        expect(closeDatabase).toHaveBeenCalledOnce();
    });

    it('never prints the texts of the book when a query fails', async () => {
        run.mockRejectedValue(
            new Error('Failed query: insert\nparams: متن محرمانه', {
                cause: new Error('disk full'),
            }),
        );

        await runCommand(group, { rawArgs: ['import', '/content'] });

        expect(printed.join('')).toContain('disk full');
        expect(printed.join('')).not.toContain('محرمانه');
    });
});
