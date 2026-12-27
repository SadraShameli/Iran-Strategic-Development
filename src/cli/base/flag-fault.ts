import { parseArgs } from 'node:util';

import type { ArgDef, ArgsDef, CommandDef, Resolvable } from 'citty';

interface Option {
    readonly short?: string;
    readonly type: 'boolean' | 'string';
}

const HELP_FLAGS: ReadonlySet<string> = new Set(['--help', '-h']);
const VERSION_FLAGS: ReadonlySet<string> = new Set(['--version', '-v']);
const NEGATION = /^no-/u;

export async function findFlagFault(
    rawArgs: readonly string[],
    { args, subCommands }: CommandDef,
    path: string,
): Promise<null | string> {
    const [name = '', ...rest] = rawArgs;
    const isVersion = rest.length === 0 && VERSION_FLAGS.has(name);
    if (isVersion || rawArgs.some((word) => HELP_FLAGS.has(word))) return null;
    const commands = await resolved(subCommands);
    if (commands === undefined) {
        return unknownFlagIn(rawArgs, (await resolved(args)) ?? {}, path);
    }
    if (name.startsWith('-')) {
        return `${name} stands before the command. Flags come last, after "${path} <command>".`;
    }
    const command = Object.hasOwn(commands, name)
        ? await resolved(commands[name])
        : undefined;
    return command === undefined
        ? null
        : findFlagFault(rest, command, `${path} ${name}`);
}

function camelOf(name: string): string {
    return name.replaceAll(/-(\w)/gu, (_, letter: string) =>
        letter.toUpperCase(),
    );
}

function kebabOf(name: string): string {
    return name.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
}

function optionsOf(name: string, def: ArgDef): [string, Option][] {
    const aliases = 'alias' in def ? [def.alias ?? []].flat() : [];
    const short = aliases.find((alias) => alias.length === 1);
    const type = def.type === 'boolean' ? 'boolean' : 'string';
    const long = aliases.filter((alias) => alias.length > 1);
    const names = new Set([name, kebabOf(name), camelOf(name), ...long]);
    return [...names].map((one) => [
        one,
        one === name && short !== undefined ? { short, type } : { type },
    ]);
}

async function resolved<T>(
    value: Resolvable<T> | undefined,
): Promise<T | undefined> {
    return typeof value === 'function'
        ? (value as () => Promise<T> | T)()
        : value;
}

function unknownFlagIn(
    rawArgs: readonly string[],
    argsDef: ArgsDef,
    path: string,
): null | string {
    const flags = Object.entries(argsDef).filter(
        ([, { type }]) => type !== 'positional',
    );
    const options = Object.fromEntries(
        flags.flatMap(([name, def]) => optionsOf(name, def)),
    );
    const { tokens } = parseArgs({
        allowPositionals: true,
        args: [...rawArgs],
        options,
        strict: false,
        tokens: true,
    });
    const unknown = tokens
        .filter((token) => token.kind === 'option')
        .find(
            ({ name }) =>
                !Object.hasOwn(options, name) &&
                !Object.hasOwn(options, name.replace(NEGATION, '')),
        );
    if (unknown === undefined) return null;
    const known = flags.map(([name]) => `--${kebabOf(name)}`).join(', ');
    return `Unknown flag ${unknown.rawName} for "${path}". ${known === '' ? 'It takes no flags.' : `Its flags: ${known}.`}`;
}
