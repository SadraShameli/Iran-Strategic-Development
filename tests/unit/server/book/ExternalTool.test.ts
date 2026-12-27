import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    ExternalTool,
    probeVersion,
    type ProcessResult,
    type RunOptions,
} from '~/server/book/ExternalTool';

import { writeExecutable } from './fakeExecutables';

class ProbeTool extends ExternalTool {
    readonly installCommand: string;

    constructor(
        readonly command: string,
        searchPath: string,
        timeoutMs?: number,
    ) {
        super(searchPath, timeoutMs);
        this.installCommand = `brew install ${command}`;
    }

    checked(args: readonly string[]): Promise<string> {
        return this.execute(args);
    }

    result(
        args: readonly string[],
        options?: RunOptions,
    ): Promise<ProcessResult> {
        return this.run(args, options);
    }
}

const root = await mkdtemp(path.join(tmpdir(), 'external-tool-'));
const first = path.join(root, 'first');
const second = path.join(root, 'second');
const searchPath = [first, '', second].join(path.delimiter);

beforeAll(async () => {
    await writeExecutable(first, 'probe', String.raw`printf 'first:%s\n' "$@"`);
    await writeExecutable(
        second,
        'probe',
        String.raw`printf 'second:%s\n' "$@"`,
    );
    await writeExecutable(
        second,
        'only-second',
        String.raw`printf 'second:%s\n' "$@"`,
    );
    await writeExecutable(
        first,
        'failing',
        `echo "cannot open archive" >&2\nexit 3`,
    );
    await writeExecutable(first, 'versioned', `echo "typst 0.15.1 (9dfd3a08)"`);
    await writeExecutable(first, 'not-executable', 'exit 0', 0o644);
    await mkdir(path.join(second, 'a-directory'));
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

function tool(command: string, directories = searchPath): ProbeTool {
    return new ProbeTool(command, directories);
}

describe('ExternalTool.find', () => {
    it('returns the first executable in PATH order', async () => {
        await expect(tool('probe').find()).resolves.toBe(
            path.join(first, 'probe'),
        );
        await expect(tool('only-second').find()).resolves.toBe(
            path.join(second, 'only-second'),
        );
    });

    it.each(['not-executable', 'a-directory', 'nowhere'])(
        'does not take %s for a program',
        async (command) => {
            await expect(tool(command).find()).resolves.toBeNull();
        },
    );
});

describe('ExternalTool.resolve', () => {
    it('explains how to install a missing program', async () => {
        await expect(tool('nowhere').resolve()).rejects.toThrow(
            'nowhere not found. Install it with: brew install nowhere',
        );
    });

    it('looks again after a failed lookup, so a program installed later is found', async () => {
        const later = path.join(root, 'later');
        const missingAtFirst = tool('arrives-later', later);

        await expect(missingAtFirst.resolve()).rejects.toThrow(
            'arrives-later not found',
        );
        await writeExecutable(later, 'arrives-later', 'exit 0');
        await expect(missingAtFirst.resolve()).resolves.toBe(
            path.join(later, 'arrives-later'),
        );
    });
});

describe('ExternalTool.execute', () => {
    it('passes every argument as is, without a shell', async () => {
        const output = await tool('probe').checked([
            'a b',
            '$(whoami)',
            '«فارسی»',
            '*',
        ]);

        expect(output).toBe(
            'first:a b\nfirst:$(whoami)\nfirst:«فارسی»\nfirst:*\n',
        );
    });

    it("reports a failed run with the program's own error output", async () => {
        await expect(tool('failing').checked(['x.docx'])).rejects.toThrow(
            'failing x.docx failed: cannot open archive',
        );
    });
});

describe('ExternalTool.run', () => {
    it('runs in the folder it is given', async () => {
        await writeExecutable(first, 'where', 'pwd -P');
        const folder = await realpath(second);

        await expect(
            tool('where').result([], { cwd: folder }),
        ).resolves.toMatchObject({
            stdout: `${folder}\n`,
        });
    });

    it('returns the exit code and both outputs instead of throwing', async () => {
        await expect(tool('failing').result(['x.docx'])).resolves.toEqual({
            exitCode: 3,
            stderr: 'cannot open archive\n',
            stdout: '',
        });
        await expect(tool('probe').result(['ok'])).resolves.toEqual({
            exitCode: 0,
            stderr: '',
            stdout: 'first:ok\n',
        });
    });
});

describe('ExternalTool failures and probeVersion', () => {
    it('rejects when the program cannot start at all', async () => {
        const gone = tool('gone');
        const binary = await writeExecutable(first, 'gone', 'exit 0');
        await gone.resolve();
        await rm(binary);

        await expect(gone.result([])).rejects.toThrow('gone could not run');
    });

    it('stops a program that runs too long', async () => {
        await writeExecutable(first, 'endless', 'exec sleep 30');

        await expect(
            new ProbeTool('endless', first, 200).result([]),
        ).rejects.toThrow('endless was stopped after 0.2 seconds');
    });

    it('stops a program nobody waits for any more', async () => {
        await writeExecutable(first, 'awaited', 'exec sleep 30');
        const leaving = new AbortController();
        const running = tool('awaited').result([], { signal: leaving.signal });

        leaving.abort();

        await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('says when the program was stopped', async () => {
        await writeExecutable(
            first,
            'stopped',
            'echo "out of memory" >&2\nkill -TERM $$',
        );

        await expect(tool('stopped').result([])).rejects.toThrow(
            'stopped was stopped by SIGTERM: out of memory',
        );
    });

    it('reads a version, or null when the program fails or is missing', async () => {
        await expect(probeVersion(path.join(first, 'versioned'))).resolves.toBe(
            '0.15.1',
        );
        await expect(
            probeVersion(path.join(first, 'failing')),
        ).resolves.toBeNull();
        await expect(
            probeVersion(path.join(root, 'missing-binary')),
        ).resolves.toBeNull();
    });
});
