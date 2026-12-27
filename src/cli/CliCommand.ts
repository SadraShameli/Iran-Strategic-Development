import {
    type ArgsDef,
    type CommandDef,
    type CommandMeta,
    defineCommand,
    type ParsedArgs,
} from 'citty';
import type { z } from 'zod';

import { attempt } from '~/cli/base/attempt';

export abstract class CliCommand<A extends ArgsDef> {
    abstract readonly meta: CommandMeta;
    abstract readonly args: A;

    protected abstract execute(args: ParsedArgs<A>): Promise<void>;

    toCommand(): CommandDef<A> {
        return defineCommand<A>({
            args: this.args,
            meta: this.meta,
            run: ({ args }) => attempt(() => this.execute(args)),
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
