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
import {
    TranslationImporter,
    type TranslationImportResult,
} from '~/server/book/TranslationImporter';

const RESULT: TranslationImportResult = {
    filled: ['خاک', 'آب'],
    isWritten: false,
    kept: ['باغ'],
    missing: ['نور'],
    unused: ['باد'],
};

const closeDatabase = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.hoisted(() => {
    vi.resetModules();
});

vi.mock('~/server/db', async (importOriginal) => {
    const original = await importOriginal<typeof database>();
    return { ...original, closeDatabase };
});

const run = vi.spyOn(TranslationImporter.prototype, 'run');
const outputs = [process.stdout, process.stderr].map((stream) =>
    vi.spyOn(stream, 'write'),
);
const printed: string[] = [];

beforeEach(() => {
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
    for (const output of outputs) output.mockReset();
    process.exitCode = undefined;
});

afterAll(() => {
    vi.doUnmock('~/server/db');
    vi.resetModules();
    vi.restoreAllMocks();
});

describe('content titles', () => {
    it('says what it would fill in and fails without --yes', async () => {
        await runCommand(group, { rawArgs: ['titles', 'titles.yml'] });

        expect(run).toHaveBeenCalledExactlyOnceWith({
            canWrite: false,
            file: path.resolve('titles.yml'),
        });
        const text = printed.join('');
        expect(text).toContain('Filled in: 2 titles');
        expect(text).toContain('  + خاک');
        expect(text).toContain('Already translated: 1 title');
        expect(text).toContain('  = باغ');
        expect(text).toContain('In the file, but not in the book: 1 title');
        expect(text).toContain('  ? باد');
        expect(text).toContain('In the book, without a translation: 1 title');
        expect(text).toContain('  - نور');
        expect(text).toContain('Nothing was written. Run again with --yes');
        expect(process.exitCode).toBe(1);
        expect(closeDatabase).toHaveBeenCalledOnce();
    });

    it('writes with --yes', async () => {
        run.mockResolvedValue({ ...RESULT, isWritten: true });

        await runCommand(group, { rawArgs: ['titles', '/titles.yml', '--yes'] });

        expect(run).toHaveBeenCalledWith({
            canWrite: true,
            file: '/titles.yml',
        });
        expect(printed.join('')).toContain('Wrote 2 titles to the book');
        expect(process.exitCode).toBeUndefined();
    });

    it('never writes with --dry-run', async () => {
        await runCommand(group, {
            rawArgs: ['titles', '/titles.yml', '--yes', '--dry-run'],
        });

        expect(run).toHaveBeenCalledWith({
            canWrite: false,
            file: '/titles.yml',
        });
        expect(printed.join('')).toContain('nothing was written');
        expect(process.exitCode).toBeUndefined();
    });

    it('is content when there is nothing left to fill in', async () => {
        run.mockResolvedValue({ ...RESULT, filled: [] });

        await runCommand(group, { rawArgs: ['titles', '/titles.yml'] });

        expect(printed.join('')).toContain('Nothing to fill in');
        expect(process.exitCode).toBeUndefined();
    });

    it('fails with the reason', async () => {
        run.mockRejectedValue(new Error('The database has no book yet.'));

        await runCommand(group, { rawArgs: ['titles', '/titles.yml'] });

        expect(printed.join('')).toContain('The database has no book yet.');
        expect(process.exitCode).toBe(1);
        expect(closeDatabase).toHaveBeenCalledOnce();
    });
});
