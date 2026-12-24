import type { ArgDef, ArgsDef, CommandDef, Resolvable } from 'citty';

import { findUnknownFlag, unknownFlagMessage } from '~/cli/unknownFlagGuard';

const COMMAND_LINE = /bun run cli\b[^\n)`]*/gu;
const COMMAND_PREFIX = /^bun run cli\b/u;
const OPTIONAL_GROUP = /[[\]]/gu;
const WORD_OR_QUOTED = /"[^"]*"|'[^']*'|\S+/gu;
const QUOTED = /^(["'])(.*)\1$/u;
const FLAG_DASHES = /^-{1,2}/u;
const NAME_SEPARATORS = /[-_]/gu;
const PLACEHOLDER = /^(?:<[^>]+>|\*)$/u;
const ALTERNATIVE = '|';
const NEGATION = 'no-';
const WILDCARD = '*';

export function commandLinesIn(text: string): string[] {
    return (text.match(COMMAND_LINE) ?? []).map((line) => line.trim());
}

export async function problemsWithCommandLine(
    commandLine: string,
    root: CommandDef,
    rootName = 'cli',
): Promise<string[]> {
    const tokens = tokensOf(commandLine);
    let command = root;
    let commandPath = rootName;
    let index = 0;
    for (;;) {
        const subCommands = await resolved(command.subCommands);
        if (subCommands === undefined || Object.keys(subCommands).length === 0)
            break;
        const name = tokens[index];
        if (name === WILDCARD) return [];
        if (name === undefined || name.startsWith('-')) {
            return [
                `"${commandPath}" needs one of its subcommands: ${Object.keys(subCommands).join(', ')}`,
            ];
        }
        const names = alternativesAt(tokens, index);
        const unknown = names.filter(
            (candidate) => !Object.hasOwn(subCommands, candidate),
        );
        const subCommand = await resolved(subCommands[name]);
        if (subCommand === undefined || unknown.length > 0) {
            return unknown.map(
                (candidate) =>
                    `"${commandPath}" has no subcommand "${candidate}"`,
            );
        }
        if (names.length > 1) return [];
        command = subCommand;
        commandPath += ` ${name}`;
        index += 1;
    }
    const unknownFlag = await findUnknownFlag(argvOf(tokens), root, rootName);
    return [
        ...(unknownFlag === null ? [] : [unknownFlagMessage(unknownFlag)]),
        ...argumentProblems(
            tokens.slice(index),
            (await resolved(command.args)) ?? {},
            commandPath,
        ),
    ];
}

function aliasesOf(def: ArgDef): string[] {
    return 'alias' in def && def.alias !== undefined ? [def.alias].flat() : [];
}

function alternativesAt(tokens: readonly string[], start: number): string[] {
    const names = [tokens[start] ?? ''];
    for (
        let index = start + 1;
        tokens[index] === ALTERNATIVE &&
        tokens[index + 1]?.startsWith('-') === false;
        index += 2
    ) {
        names.push(tokens[index + 1] ?? '');
    }
    return names;
}

function argumentProblems(
    tokens: readonly string[],
    args: ArgsDef,
    commandPath: string,
): string[] {
    const problems: string[] = [];
    const positionals: string[] = [];
    let isOpenEnded = false;
    for (let index = 0; index < tokens.length; index += 1) {
        const token = tokens[index] ?? '';
        if (token === ALTERNATIVE) {
            continue;
        }
        if (token === WILDCARD) {
            isOpenEnded = true;
        } else if (token.startsWith('-')) {
            const [flag, inlineValue] = splitFlag(token);
            const def = declaredFlag(args, flag.replace(FLAG_DASHES, ''));
            if (def === undefined) continue;
            if (def.type === 'boolean') {
                if (inlineValue !== undefined) {
                    problems.push(`${flag} is a switch and takes no value`);
                }
                continue;
            }
            const value = inlineValue ?? tokens[index + 1];
            if (value === undefined || value.startsWith('-')) {
                problems.push(`${flag} needs a value`);
                continue;
            }
            if (inlineValue === undefined) index += 1;
            if (value === WILDCARD) isOpenEnded = true;
            if (def.type === 'enum') {
                problems.push(...choiceProblems(flag, value, def.options));
            }
        } else {
            positionals.push(token);
        }
    }
    return [
        ...problems,
        ...positionalProblems(positionals, isOpenEnded, args, commandPath),
    ];
}

function argvOf(tokens: readonly string[]): string[] {
    return tokens
        .filter((token) => token !== WILDCARD && token !== ALTERNATIVE)
        .map((token) => token.split(ALTERNATIVE, 1)[0] ?? token);
}

function choiceProblems(
    flag: string,
    value: string,
    options: readonly string[] = [],
): string[] {
    return value
        .split(ALTERNATIVE)
        .filter((choice) => !PLACEHOLDER.test(choice))
        .filter((choice) => !options.includes(choice))
        .map(
            (choice) =>
                `${flag} accepts ${options.join(', ')}, not "${choice}"`,
        );
}

function comparable(name: string): string {
    return name.replaceAll(NAME_SEPARATORS, '').toLowerCase();
}

function declaredFlag(args: ArgsDef, name: string): ArgDef | undefined {
    const wanted = new Set([comparable(name)]);
    if (name.startsWith(NEGATION)) {
        wanted.add(comparable(name.slice(NEGATION.length)));
    }
    return Object.entries(args).find(
        ([key, def]) =>
            def.type !== 'positional' &&
            [key, ...aliasesOf(def)].some((candidate) =>
                wanted.has(comparable(candidate)),
            ),
    )?.[1];
}

function positionalProblems(
    positionals: readonly string[],
    isOpenEnded: boolean,
    args: ArgsDef,
    commandPath: string,
): string[] {
    const declared = Object.entries(args).filter(
        ([, def]) => def.type === 'positional',
    );
    if (declared.length === 0) {
        return positionals.map(
            (word) =>
                `"${commandPath}" takes no arguments, but this line passes "${word}"`,
        );
    }
    return isOpenEnded
        ? []
        : declared
              .filter(
                  ([, def]) =>
                      def.required !== false && def.default === undefined,
              )
              .slice(positionals.length)
              .map(([name]) => `"${commandPath}" needs <${name}>`);
}

async function resolved<T>(
    value: Resolvable<T> | undefined,
): Promise<T | undefined> {
    return typeof value === 'function'
        ? (value as () => Promise<T> | T)()
        : value;
}

function splitFlag(token: string): [string, string | undefined] {
    const equals = token.indexOf('=');
    return equals === -1
        ? [token, undefined]
        : [token.slice(0, equals), token.slice(equals + 1)];
}

function tokensOf(commandLine: string): string[] {
    const words =
        commandLine
            .replace(COMMAND_PREFIX, '')
            .replaceAll(OPTIONAL_GROUP, ' ')
            .match(WORD_OR_QUOTED) ?? [];
    return words.map((word) => word.replace(QUOTED, '$2'));
}
