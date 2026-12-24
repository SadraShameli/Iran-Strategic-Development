import 'server-only';

import type { ProcessResult } from '~/server/book/ExternalTool';

import { Tool } from '~/lib/book/tools';
import { type TurnRequest, TypstTurns } from '~/server/book/TypstTurns';
import { VersionedTool } from '~/server/book/VersionedTool';

export interface CompileOptions extends TypstProjectOptions {
    readonly output: string;
    readonly pages?: string;
}

export interface TypstProjectOptions extends TurnRequest {
    readonly fontPaths: readonly string[];
    readonly input: string;
    readonly inputs?: Readonly<Record<string, string>>;
    readonly root: string;
}

const FIXED_CREATION_TIME = '0';
const TIMEOUT_MS = 120_000;

export class TypstTool extends VersionedTool {
    constructor(searchPath?: string, timeoutMs = TIMEOUT_MS) {
        super(Tool.Typst, searchPath, timeoutMs);
    }

    compile(options: CompileOptions): Promise<ProcessResult> {
        return TypstTurns.shared().take(options, () =>
            this.run(
                [
                    'compile',
                    ...projectArguments(options),
                    ...(options.pages === undefined
                        ? []
                        : ['--pages', options.pages]),
                    options.input,
                    options.output,
                ],
                { cwd: options.root, signal: options.signal },
            ),
        );
    }

    async eval(
        expression: string,
        options: TypstProjectOptions,
    ): Promise<unknown> {
        const output = await TypstTurns.shared().take(options, () =>
            this.execute(
                [
                    'eval',
                    expression,
                    '--in',
                    options.input,
                    ...projectArguments(options),
                    '--format',
                    'json',
                ],
                { cwd: options.root, signal: options.signal },
            ),
        );
        return parseJson(output);
    }
}

function creationTimestamp(sourceDateEpoch: string | undefined): string {
    return sourceDateEpoch !== undefined && /^\d+$/u.test(sourceDateEpoch)
        ? sourceDateEpoch
        : FIXED_CREATION_TIME;
}

function parseJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function projectArguments(options: TypstProjectOptions): string[] {
    return [
        '--root',
        options.root,
        ...options.fontPaths.flatMap((path) => ['--font-path', path]),
        '--ignore-system-fonts',
        '--creation-timestamp',
        creationTimestamp(process.env.SOURCE_DATE_EPOCH),
        '--diagnostic-format',
        'short',
        ...Object.entries(options.inputs ?? {}).flatMap(([key, value]) => [
            '--input',
            `${key}=${value}`,
        ]),
    ];
}
