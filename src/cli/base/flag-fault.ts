import { parseArgs } from 'node:util';

import type { ArgDef, ArgsDef, CommandDef, Resolvable } from 'citty';

interface Flag {
    readonly choices: readonly string[] | undefined;
    readonly isSwitch: boolean;
    readonly name: string;
}

type Token = NonNullable<ReturnType<typeof parseArgs>['tokens']>[number];
type OptionToken = Extract<Token, { kind: 'option' }>;

const HELP_FLAGS: ReadonlySet<string> = new Set(['--help', '-h']);
const VERSION_FLAGS: ReadonlySet<string> = new Set(['--version', '-v']);
const NEGATION = /^no-/u;
const LOOKS_LIKE_FLAG = /^-(?:-|[a-z])/iu;
const ANY_NUMBER = '...';
const CLOSE = 2;

export async function findFlagFault(
    rawArgs: readonly string[],
    { args, subCommands }: CommandDef,
    path: string,
): Promise<null | string> {
    const [name = '', ...rest] = rawArgs;
    if (rawArgs.some((word) => HELP_FLAGS.has(word))) return null;
    const commands = await resolved(subCommands);
    if (commands === undefined) {
        return faultIn(rawArgs, (await resolved(args)) ?? {}, path);
    }
    if (rest.length === 0 && VERSION_FLAGS.has(name)) return null;
    if (name.startsWith('-')) {
        return `${withoutValue(name)} stands before the command. Flags come last, after "${path} <command>".`;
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

function editsBetween(one: string, other: string): number {
    let row = Array.from({ length: other.length + 1 }, (_, place) => place);
    for (let index = 1; index <= one.length; index += 1) {
        const next = [index];
        for (let place = 1; place <= other.length; place += 1) {
            const isSame = one.at(index - 1) === other.at(place - 1);
            next.push(
                Math.min(
                    (row[place] ?? 0) + 1,
                    (next[place - 1] ?? 0) + 1,
                    (row[place - 1] ?? 0) + (isSame ? 0 : 1),
                ),
            );
        }
        row = next;
    }
    return row.at(-1) ?? 0;
}

function faultIn(
    rawArgs: readonly string[],
    argsDef: ArgsDef,
    path: string,
): null | string {
    const defined = Object.entries(argsDef);
    const flags = new Map(
        defined.flatMap(([name, def]) =>
            def.type === 'positional'
                ? []
                : namesOf(name, def).map((one) => [one, flagOf(name, def)]),
        ),
    );
    const { tokens } = parseArgs({
        allowPositionals: true,
        args: [...rawArgs],
        options: Object.fromEntries(
            [...flags].map(([name, { isSwitch }]) => [
                name,
                {
                    type: isSwitch ? 'boolean' : 'string',
                    ...(name.length === 1 && { short: name }),
                },
            ]),
        ),
        strict: false,
        tokens: true,
    });
    for (const token of tokens) {
        const fault =
            token.kind === 'option' ? faultOf(token, flags, path) : null;
        if (fault !== null) return fault;
    }
    const places = defined.flatMap(([, def]) =>
        def.type === 'positional' ? [def.valueHint ?? ''] : [],
    );
    const words = tokens.filter(({ kind }) => kind === 'positional').length;
    return words > places.length && !places.at(-1)?.endsWith(ANY_NUMBER)
        ? `"${path}" takes ${places.length === 0 ? 'no' : `only ${String(places.length)}`} loose words. Is the name of a flag missing?`
        : null;
}

function faultOf(
    { inlineValue, name, rawName, value }: OptionToken,
    flags: ReadonlyMap<string, Flag>,
    path: string,
): null | string {
    const flag = flags.get(name) ?? flags.get(name.replace(NEGATION, ''));
    if (flag === undefined) {
        return `Unknown flag ${rawName} for "${path}". ${helpWith(name, flags)}`;
    }
    if (flag.isSwitch) {
        return value === undefined
            ? null
            : `${rawName} is a switch and takes no value. Leave it out for no.`;
    }
    if (value === undefined || value.trim() === '') {
        return `${rawName} needs a value.`;
    }
    if (!inlineValue && LOOKS_LIKE_FLAG.test(value)) {
        return `${rawName} needs a value. If ${value} is the value, write ${rawName}="${value}".`;
    }
    return flag.choices === undefined || flag.choices.includes(value)
        ? null
        : `${rawName} takes one of these: ${flag.choices.join(', ')}.`;
}

function flagOf(name: string, def: ArgDef): Flag {
    return {
        choices: def.type === 'enum' ? def.options : undefined,
        isSwitch: def.type === 'boolean',
        name: kebabOf(name),
    };
}

function helpWith(typed: string, flags: ReadonlyMap<string, Flag>): string {
    const known = [...new Set([...flags.values()].map(({ name }) => name))];
    if (known.length === 0) return 'It takes no flags.';
    const wanted = kebabOf(typed.replace(NEGATION, ''));
    const [close] = known
        .filter((name) => name.length > CLOSE)
        .map((name) => ({ edits: editsBetween(wanted, name), name }))
        .filter(({ edits }) => edits <= CLOSE)
        .toSorted((one, other) => one.edits - other.edits);
    return close === undefined
        ? `Its flags: ${known.map((name) => `--${name}`).join(', ')}.`
        : `Did you mean --${close.name}?`;
}

function kebabOf(name: string): string {
    return name.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
}

function namesOf(name: string, def: ArgDef): string[] {
    const aliases = 'alias' in def ? [def.alias ?? []].flat() : [];
    return [...new Set([name, kebabOf(name), camelOf(name), ...aliases])];
}

async function resolved<T>(
    value: Resolvable<T> | undefined,
): Promise<T | undefined> {
    return typeof value === 'function'
        ? (value as () => Promise<T> | T)()
        : value;
}

function withoutValue(word: string): string {
    return word.split('=', 1)[0] ?? word;
}
