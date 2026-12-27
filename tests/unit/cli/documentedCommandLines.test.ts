import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { defineCommand } from 'citty';
import { describe, expect, it } from 'vitest';

import { main } from '~/cli/index';

import {
    commandLinesIn,
    problemsWithCommandLine,
} from './documentedCommandLines';

const find = defineCommand({
    args: {
        chapter: { description: 'Chapter', type: 'string' },
        dryRun: { description: 'Only print', type: 'boolean' },
        mode: {
            description: 'Speed',
            options: ['fast', 'slow'],
            type: 'enum',
        },
        query: { description: 'Words', required: true, type: 'positional' },
        report: { alias: 'r', description: 'Report path', type: 'string' },
    },
    meta: { name: 'find' },
});

const open = defineCommand({
    args: { open: { description: 'Open it', type: 'boolean' } },
    meta: { name: 'open' },
});

const book = defineCommand({
    meta: { name: 'book' },
    subCommands: { find: async () => find, open: () => open },
});

const root = defineCommand({
    meta: { name: 'cli' },
    subCommands: { book: () => book },
});

describe('commandLinesIn', () => {
    it('finds command lines in code spans, permission patterns and code blocks', () => {
        const markdown = [
            '---',
            'allowed-tools:',
            '    - Bash(bun run cli book find *)',
            '---',
            'Run `bun run cli book find "<phrase>" --mode fast`, then `bun run cli book open`.',
            '',
            '```sh',
            'bun run cli book open --open',
            '```',
        ].join('\n');

        expect(commandLinesIn(markdown)).toEqual([
            'bun run cli book find *',
            'bun run cli book find "<phrase>" --mode fast',
            'bun run cli book open',
            'bun run cli book open --open',
        ]);
    });

    it('ignores other scripts', () => {
        expect(
            commandLinesIn('Run `bun run dev`, then `bun run client --x`.'),
        ).toEqual([]);
    });
});

describe('problemsWithCommandLine', () => {
    it.each([
        'bun run cli book find "<phrase>" [--chapter n | --dry-run] [--mode fast|slow]',
        'bun run cli book find نظام آموزشی --mode=slow --no-dry-run -r out.md',
        'bun run cli book find "<phrase>" --mode <mode> --report=out.md',
        'bun run cli book open [--open]',
        'bun run cli book find | open',
        'bun run cli *',
        'bun run cli book *',
        'bun run cli book find *',
        'bun run cli book find --mode *',
    ])('accepts %j', async (commandLine) => {
        await expect(
            problemsWithCommandLine(commandLine, root),
        ).resolves.toEqual([]);
    });

    it.each([
        [
            'bun run cli book find | opne | shut',
            [
                '"cli book" has no subcommand "opne"',
                '"cli book" has no subcommand "shut"',
            ],
        ],
        ['bun run cli book fnd "x"', ['"cli book" has no subcommand "fnd"']],
        [
            'bun run cli book',
            ['"cli book" needs one of its subcommands: find, open'],
        ],
        [
            'bun run cli book --open',
            ['"cli book" needs one of its subcommands: find, open'],
        ],
        [
            'bun run cli book constructor',
            ['"cli book" has no subcommand "constructor"'],
        ],
        [
            'bun run cli book find x --mod fast',
            [
                'Unknown flag --mod for "cli book find". Its flags: --chapter, --dry-run, --mode, --report.',
            ],
        ],
        [
            'bun run cli book find x [--mode fast|quick|<mode>]',
            ['--mode accepts fast, slow, not "quick"'],
        ],
        ['bun run cli book find x --chapter', ['--chapter needs a value']],
        [
            'bun run cli book find x --report --dry-run',
            ['--report needs a value'],
        ],
        [
            'bun run cli book open --open=yes',
            ['--open is a switch and takes no value'],
        ],
        [
            'bun run cli book open --open now',
            ['"cli book open" takes no arguments, but this line passes "now"'],
        ],
        ['bun run cli book find --dry-run', ['"cli book find" needs <query>']],
    ])('reports %j', async (commandLine, problems) => {
        await expect(
            problemsWithCommandLine(commandLine, root),
        ).resolves.toEqual(problems);
    });
});

const REPOSITORY = path.join(import.meta.dirname, '../../..');

const documents = ['CLAUDE.md', 'README.md', '.claude/settings.json'];

const linesPerDocument = await Promise.all(
    documents.map(async (document) =>
        commandLinesIn(
            await readFile(path.join(REPOSITORY, document), 'utf8'),
        ).map((commandLine) => ({ commandLine, document })),
    ),
);

const documented = linesPerDocument.flat();

const checked = await Promise.all(
    documented.map(async (entry) => ({
        ...entry,
        problems: await problemsWithCommandLine(entry.commandLine, main),
    })),
);

describe('the command lines in CLAUDE.md, the README and the Claude settings', () => {
    it('are found in every document', () => {
        expect(new Set(documented.map((entry) => entry.document))).toEqual(
            new Set(documents),
        );
    });

    it.each(checked)(
        '$document: `$commandLine` matches the real CLI',
        ({ problems }) => {
            expect(problems).toEqual([]);
        },
    );
});
