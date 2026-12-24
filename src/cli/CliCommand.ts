import type { z } from 'zod';

import {
    type ArgsDef,
    type CommandDef,
    type CommandMeta,
    defineCommand,
    type ParsedArgs,
} from 'citty';

import { ui } from '~/cli/ui';
import { describeError, isQueryError } from '~/server/describeError';

export abstract class CliCommand<A extends ArgsDef> {
    abstract readonly meta: CommandMeta;
    abstract readonly args: A;

    private async run(args: ParsedArgs<A>): Promise<void> {
        try {
            await this.execute(args);
        } catch (error) {
            ui.fail(error instanceof Error ? messageOf(error) : String(error));
            process.exitCode = 1;
        }
    }

    protected abstract execute(args: ParsedArgs<A>): Promise<void>;

    toCommand(): CommandDef<A> {
        return defineCommand<A>({
            args: this.args,
            meta: this.meta,
            run: ({ args }) => this.run(args),
        });
    }

    protected parse<T>(schema: z.ZodType<T>, input: unknown): T {
        const result = schema.safeParse(input);
        if (result.success) return result.data;
        const issues = result.error.issues.map((issue) => {
            const path = issue.path.map(String).join('.');
            return path === '' ? issue.message : `${path}: ${issue.message}`;
        });
        throw new Error(issues.join('\n'));
    }
}

function messageOf(error: Error): string {
    return isQueryError(error) ? describeError(error) : error.message;
}
