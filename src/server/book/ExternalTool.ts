import 'server-only';
import { execFile } from 'node:child_process';
import path from 'node:path';

import { parseVersion } from '~/lib/book/tools';
import { isExecutableFile } from '~/server/book/files';

export interface ProcessResult {
    readonly exitCode: number;
    readonly stderr: string;
    readonly stdout: string;
}

export interface RunOptions {
    readonly cwd?: string;
    readonly signal?: AbortSignal | undefined;
}

interface ProgramOptions extends RunOptions {
    readonly timeoutMs?: number | undefined;
}

const MAX_BUFFER = 64 * 1024 * 1024;
const MILLISECONDS_PER_SECOND = 1000;

export abstract class ExternalTool {
    private resolving: Promise<string> | undefined;
    abstract readonly command: string;
    abstract readonly installCommand: string;

    constructor(
        private readonly searchPath: string = process.env.PATH ?? '',
        private readonly timeoutMs?: number,
    ) {}

    private async locate(): Promise<string> {
        const executable = await this.find();
        if (executable === null) {
            throw new Error(
                `${this.command} not found. Install it with: ${this.installCommand}`,
            );
        }
        return executable;
    }

    private async locateOrForget(): Promise<string> {
        try {
            return await this.locate();
        } catch (error) {
            this.resolving = undefined;
            throw error;
        }
    }

    async find(): Promise<null | string> {
        const candidates = this.searchPath
            .split(path.delimiter)
            .filter((directory) => directory !== '')
            .map((directory) => path.join(directory, this.command));
        const executable = await Promise.all(candidates.map(isExecutableFile));
        return candidates[executable.indexOf(true)] ?? null;
    }

    resolve(): Promise<string> {
        this.resolving ??= this.locateOrForget();
        return this.resolving;
    }

    protected async run(
        args: readonly string[],
        options: RunOptions = {},
    ): Promise<ProcessResult> {
        return runProgram(await this.resolve(), args, {
            ...options,
            timeoutMs: this.timeoutMs,
        });
    }

    protected async execute(
        args: readonly string[],
        options?: RunOptions,
    ): Promise<string> {
        const result = await this.run(args, options);
        if (result.exitCode === 0) return result.stdout;
        const detail = result.stderr.trim() || `exit code ${result.exitCode}`;
        throw new Error(
            `${[this.command, ...args].join(' ')} failed: ${detail}`,
        );
    }
}

export async function probeVersion(binary: string): Promise<null | string> {
    try {
        const result = await runProgram(binary, ['--version']);
        return result.exitCode === 0 ? parseVersion(result.stdout) : null;
    } catch {
        return null;
    }
}

function runProgram(
    binary: string,
    args: readonly string[],
    { cwd, signal, timeoutMs }: ProgramOptions = {},
): Promise<ProcessResult> {
    return new Promise((resolve, reject) => {
        execFile(
            binary,
            [...args],
            {
                cwd,
                encoding: 'utf8',
                killSignal: 'SIGKILL',
                maxBuffer: MAX_BUFFER,
                signal,
                timeout: timeoutMs,
            },
            (error, stdout, stderr) => {
                if (error === null) {
                    resolve({ exitCode: 0, stderr, stdout });
                } else if (typeof error.code === 'number') {
                    resolve({ exitCode: error.code, stderr, stdout });
                } else if (signal?.aborted === true) {
                    reject(
                        new DOMException('Nobody waits any more', 'AbortError'),
                    );
                } else if (timeoutMs !== undefined && error.killed) {
                    reject(
                        new Error(
                            `${path.basename(binary)} was stopped after ${timeoutMs / MILLISECONDS_PER_SECOND} seconds`,
                        ),
                    );
                } else if (error.signal) {
                    reject(
                        new Error(
                            [
                                `${path.basename(binary)} was stopped by ${error.signal}`,
                                stderr.trim(),
                            ]
                                .filter(Boolean)
                                .join(': '),
                        ),
                    );
                } else {
                    reject(
                        new Error(
                            `${path.basename(binary)} could not run: ${error.message}`,
                        ),
                    );
                }
            },
        );
    });
}
