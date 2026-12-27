import { type ArgsDef, type ParsedArgs, runCommand } from 'citty';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { CliCommand } from '~/cli/CliCommand';

const greetArgs = {
    count: {
        description: 'How many greetings',
        type: 'string',
    },
    name: {
        description: 'Who to greet',
        required: true,
        type: 'positional',
    },
} as const satisfies ArgsDef;

const greetInput = z.object({
    count: z.coerce.number().int().positive(),
    name: z.string().min(2),
});

class GreetCommand extends CliCommand<typeof greetArgs> {
    readonly meta = { description: 'Greets someone', name: 'greet' };
    readonly args = greetArgs;
    greeted: string[] = [];

    protected async execute(args: ParsedArgs<typeof greetArgs>): Promise<void> {
        const input = this.parse(greetInput, {
            count: args.count ?? '1',
            name: args.name,
        });
        for (let index = 0; index < input.count; index++) {
            this.greeted.push(input.name);
        }
    }
}

class ThrowingCommand extends CliCommand<ArgsDef> {
    readonly meta = { description: 'Always fails', name: 'throwing' };
    readonly args = {};

    constructor(private readonly thrown: unknown) {
        super();
    }

    protected async execute(): Promise<void> {
        throw this.thrown;
    }
}

describe('CliCommand', () => {
    let stderr: string[];

    beforeEach(() => {
        process.exitCode = 0;
        stderr = [];
        vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
            stderr.push(String(chunk));
            return true;
        });
    });

    afterEach(() => {
        process.exitCode = 0;
        vi.restoreAllMocks();
    });

    it('turns into a citty command that keeps its meta and args', () => {
        const command = new GreetCommand().toCommand();

        expect(command.meta).toEqual({
            description: 'Greets someone',
            name: 'greet',
        });
        expect(command.args).toBe(greetArgs);
    });

    it('runs execute with the parsed arguments and leaves the exit code alone on success', async () => {
        const greet = new GreetCommand();

        await runCommand(greet.toCommand(), {
            rawArgs: ['Ada', '--count', '2'],
        });

        expect(greet.greeted).toEqual(['Ada', 'Ada']);
        expect(process.exitCode).toBe(0);
        expect(stderr).toEqual([]);
    });

    it('reports a thrown error on stderr and sets exit code 1 instead of throwing', async () => {
        const command = new ThrowingCommand(
            new Error('disk is full'),
        ).toCommand();

        await expect(
            runCommand(command, { rawArgs: [] }),
        ).resolves.toBeDefined();

        expect(process.exitCode).toBe(1);
        expect(stderr.join('')).toContain('disk is full');
    });

    it('reports a thrown non-Error value as text', async () => {
        const command = new ThrowingCommand('plain failure').toCommand();

        await runCommand(command, { rawArgs: [] });

        expect(process.exitCode).toBe(1);
        expect(stderr.join('')).toContain('plain failure');
    });

    it('prints every validation issue and sets exit code 1', async () => {
        const greet = new GreetCommand();

        await runCommand(greet.toCommand(), {
            rawArgs: ['A', '--count', '-3'],
        });

        const output = stderr.join('');
        expect(process.exitCode).toBe(1);
        expect(output).toContain('count');
        expect(output).toContain('name');
        expect(greet.greeted).toEqual([]);
    });
});
