import { defineCommand } from 'citty';
import { describe, expect, it } from 'vitest';

import { findFlagFault } from '~/cli/base/flag-fault';

const load = defineCommand({
    args: {
        amount: { description: 'How much', type: 'string' },
        count: { alias: 'c', description: 'How many', type: 'string' },
        dryRun: { description: 'Write nothing', type: 'boolean' },
        folder: { description: 'Where from', type: 'positional' },
        kind: { description: 'What', options: ['all', 'new'], type: 'enum' },
    },
    meta: { name: 'load' },
});
const plain = defineCommand({ meta: { name: 'plain' } });
const root = defineCommand({
    meta: { name: 'cli' },
    subCommands: {
        many: defineCommand({
            args: {
                names: {
                    description: 'Which',
                    required: false,
                    type: 'positional',
                    valueHint: 'names...',
                },
            },
            meta: { name: 'many' },
        }),
        texts: () =>
            defineCommand({
                meta: { name: 'texts' },
                subCommands: { load: async () => load, plain },
            }),
    },
});

function faultIn(line: string): Promise<null | string> {
    return findFlagFault(line.split(' '), root, 'cli');
}

describe('a flag that a command does not know', () => {
    it.each([
        'texts load ./folder',
        'texts load ./folder --dry-run --count 3 --kind new',
        'texts load ./folder --dryRun -c 3 --count=3',
        'texts load ./folder --no-dry-run',
        'texts load --count -5',
        'many one two three',
        'texts load --count=--5',
        'texts plain',
    ])('lets %s through', async (line) => {
        await expect(faultIn(line)).resolves.toBeNull();
    });

    it.each(['--help', '-h', '--version', 'texts --help', 'texts load -h'])(
        'leaves %s to the help',
        async (line) => {
            await expect(faultIn(line)).resolves.toBeNull();
        },
    );

    it('leaves a command that does not exist to the help', async () => {
        await expect(faultIn('texts lod --count 3')).resolves.toBeNull();
    });

    it('is named with its command and the flags there are, never its value', async () => {
        await expect(faultIn('texts load x --secret=abc')).resolves.toBe(
            'Unknown flag --secret for "cli texts load". Its flags: --amount, --count, --dry-run, --kind.',
        );
        await expect(faultIn('texts load x --no-dri-run')).resolves.toBe(
            'Unknown flag --no-dri-run for "cli texts load". Did you mean --dry-run?',
        );
        await expect(faultIn('texts plain -x')).resolves.toBe(
            'Unknown flag -x for "cli texts plain". It takes no flags.',
        );
    });

    it('is answered with the closest flag, not with the first near one', async () => {
        await expect(faultIn('texts load x --amoun 3')).resolves.toContain(
            'Did you mean --amount?',
        );
        await expect(faultIn('texts load x --ccount 3')).resolves.toContain(
            'Did you mean --count?',
        );
    });

    it('stands after the command', async () => {
        await expect(faultIn('texts --dry-run load')).resolves.toBe(
            '--dry-run stands before the command. Flags come last, after "cli texts <command>".',
        );
    });

    it('asks for no version deep inside, where it would start the command', async () => {
        await expect(faultIn('texts load x --version')).resolves.toContain(
            'Unknown flag --version',
        );
        await expect(faultIn('texts plain -v')).resolves.toContain(
            'Unknown flag -v',
        );
    });
});

describe('a line that says something else than it seems', () => {
    it.each([
        [
            'texts load x --dry-run=no',
            '--dry-run is a switch and takes no value. Leave it out for no.',
        ],
        ['texts load x --count', '--count needs a value.'],
        ['texts load x --count=', '--count needs a value.'],
        [
            'texts load --count --dry-run',
            '--count needs a value. If --dry-run is the value, write --count="--dry-run".',
        ],
        ['texts load x --kind old', '--kind takes one of these: all, new.'],
        [
            'texts load one two',
            '"cli texts load" takes only 1 loose words. Is the name of a flag missing?',
        ],
        [
            'texts plain one',
            '"cli texts plain" takes no loose words. Is the name of a flag missing?',
        ],
    ])('stops %s', async (line, fault) => {
        await expect(faultIn(line)).resolves.toBe(fault);
    });

    it('never repeats a value', async () => {
        const fault = await faultIn('--person=x@example.org texts load');
        expect(fault).toContain('--person stands before the command.');
        expect(fault).not.toContain('example.org');
    });
});
