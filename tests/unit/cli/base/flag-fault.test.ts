import { defineCommand } from 'citty';
import { describe, expect, it } from 'vitest';

import { findFlagFault } from '~/cli/base/flag-fault';

const load = defineCommand({
    args: {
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
        'texts load ./folder -- --anything',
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
            'Unknown flag --secret for "cli texts load". Its flags: --count, --dry-run, --kind.',
        );
        await expect(faultIn('texts load x --no-dri-run')).resolves.toContain(
            'Unknown flag --no-dri-run',
        );
        await expect(faultIn('texts plain -x')).resolves.toBe(
            'Unknown flag -x for "cli texts plain". It takes no flags.',
        );
    });

    it('stands after the command', async () => {
        await expect(faultIn('texts --dry-run load')).resolves.toBe(
            '--dry-run stands before the command. Flags come last, after "cli texts <command>".',
        );
    });
});
