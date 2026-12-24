import { defineCommand } from 'citty';
import { describe, expect, it } from 'vitest';

import { findUnknownFlag, unknownFlagMessage } from '~/cli/unknownFlagGuard';

const LONG_DASH = '\u{2014}';

const leaf = defineCommand({
    args: {
        dir: { description: 'Folder', type: 'positional' },
        dryRun: { description: 'Only print', type: 'boolean' },
        mode: { description: 'Speed', options: ['fast', 'slow'], type: 'enum' },
        report: { alias: 'r', description: 'Report path', type: 'string' },
    },
    meta: { name: 'leaf' },
});

const group = defineCommand({
    meta: { name: 'group' },
    subCommands: { leaf: () => leaf },
});

const root = defineCommand({
    meta: { name: 'cli' },
    subCommands: { group: async () => group },
});

describe('findUnknownFlag', () => {
    it('rejects an unknown flag on a leaf command with the full command path', async () => {
        const issue = await findUnknownFlag(
            ['group', 'leaf', './docs', '--bogus'],
            root,
            'cli',
        );

        expect(issue).toEqual({
            commandPath: 'cli group leaf',
            flag: '--bogus',
            suggestion: null,
        });
    });

    it('suggests the closest declared flag by edit distance', async () => {
        const issue = await findUnknownFlag(
            ['group', 'leaf', '--reprot', 'out.md'],
            root,
            'cli',
        );

        expect(issue?.suggestion).toBe('report');
    });

    it('suggests nothing for a one-letter flag', async () => {
        const issue = await findUnknownFlag(
            ['group', 'leaf', '-z'],
            root,
            'cli',
        );

        expect(issue?.flag).toBe('-z');
        expect(issue?.suggestion).toBeNull();
    });

    it('accepts declared flags in kebab and camel case, aliases and their values', async () => {
        const issue = await findUnknownFlag(
            [
                'group',
                'leaf',
                './docs',
                '--dry-run',
                '--dryRun',
                '-r',
                'out.md',
                '--mode',
                'fast',
            ],
            root,
            'cli',
        );

        expect(issue).toBeNull();
    });

    it('accepts the --no- negation of a declared flag and rejects it for an undeclared one', async () => {
        await expect(
            findUnknownFlag(['group', 'leaf', '--no-dry-run'], root, 'cli'),
        ).resolves.toBeNull();

        const issue = await findUnknownFlag(
            ['group', 'leaf', '--no-bogus'],
            root,
            'cli',
        );
        expect(issue?.flag).toBe('--no-bogus');
    });

    it('accepts a negative number as the value of a string flag', async () => {
        const issue = await findUnknownFlag(
            ['group', 'leaf', '--report', '-5'],
            root,
            'cli',
        );

        expect(issue).toBeNull();
    });

    it('checks the --flag=value form by its name', async () => {
        await expect(
            findUnknownFlag(['group', 'leaf', '--report=out.md'], root, 'cli'),
        ).resolves.toBeNull();

        const issue = await findUnknownFlag(
            ['group', 'leaf', '--repo=out.md'],
            root,
            'cli',
        );
        expect(issue?.flag).toBe('--repo=out.md');
    });

    it('rejects a flag typed before a subcommand at the level it was typed', async () => {
        const atRoot = await findUnknownFlag(
            ['--bogus', 'group', 'leaf'],
            root,
            'cli',
        );
        const atGroup = await findUnknownFlag(
            ['group', '--report', 'out.md', 'leaf'],
            root,
            'cli',
        );

        expect(atRoot?.commandPath).toBe('cli');
        expect(atGroup).toEqual({
            commandPath: 'cli group',
            flag: '--report',
            suggestion: null,
        });
    });

    it.each(['--help', '-h', '--version', '-v'])(
        'lets the builtin %s pass anywhere',
        async (flag) => {
            await expect(
                findUnknownFlag([flag, 'group', 'leaf'], root, 'cli'),
            ).resolves.toBeNull();
            await expect(
                findUnknownFlag(['group', 'leaf', flag], root, 'cli'),
            ).resolves.toBeNull();
        },
    );

    it('stops looking after a -- separator', async () => {
        const issue = await findUnknownFlag(
            ['group', 'leaf', '--', '--anything'],
            root,
            'cli',
        );

        expect(issue).toBeNull();
    });

    it('leaves an unknown subcommand name to citty', async () => {
        const issue = await findUnknownFlag(['group', 'nope'], root, 'cli');

        expect(issue).toBeNull();
    });
});

describe('unknownFlagMessage', () => {
    it('names the flag and the command path, with a hint and no em dash', () => {
        const message = unknownFlagMessage({
            commandPath: 'cli corpus import',
            flag: '--reprot',
            suggestion: 'report',
        });

        expect(message).toBe(
            'Unknown flag --reprot for "cli corpus import". The closest declared flag is --report.',
        );
        expect(message).not.toContain(LONG_DASH);
    });

    it('omits the hint when nothing is a plausible match', () => {
        const message = unknownFlagMessage({
            commandPath: 'cli corpus import',
            flag: '--z',
            suggestion: null,
        });

        expect(message).toBe('Unknown flag --z for "cli corpus import".');
    });
});
