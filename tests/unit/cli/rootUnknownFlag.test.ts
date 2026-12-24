import { beforeAll, describe, expect, it } from 'vitest';

import { main } from '~/cli/index';
import { findUnknownFlag, unknownFlagMessage } from '~/cli/unknownFlagGuard';

const COLD_IMPORT_TIMEOUT_MS = 10_000;

beforeAll(async () => {
    await findUnknownFlag(['corpus', 'import', '--warmup'], main, 'cli');
}, COLD_IMPORT_TIMEOUT_MS);

describe('the real root command rejects unknown flags', () => {
    it('rejects a bogus flag before the corpus group: cli --bogus corpus import', async () => {
        const issue = await findUnknownFlag(
            ['--bogus', 'corpus', 'import'],
            main,
            'cli',
        );

        expect(issue?.flag).toBe('--bogus');
        expect(issue?.commandPath).toBe('cli');
    });

    it('rejects a bogus flag between the group and its subcommand: cli corpus --bogus import', async () => {
        const issue = await findUnknownFlag(
            ['corpus', '--bogus', 'import'],
            main,
            'cli',
        );

        expect(issue?.flag).toBe('--bogus');
        expect(issue?.commandPath).toBe('cli corpus');
    });

    it('rejects a leaf flag typed one level too early: cli corpus --dry-run import', async () => {
        const issue = await findUnknownFlag(
            ['corpus', '--dry-run', 'import'],
            main,
            'cli',
        );

        expect(issue?.flag).toBe('--dry-run');
        expect(issue?.commandPath).toBe('cli corpus');
    });

    it('rejects a --flag=value form before a subcommand', async () => {
        const issue = await findUnknownFlag(
            ['corpus', '--dry-run=yes', 'import'],
            main,
            'cli',
        );

        expect(issue?.flag).toBe('--dry-run=yes');
    });

    it('rejects a bogus flag on the import command and suggests the closest one', async () => {
        const issue = await findUnknownFlag(
            ['corpus', 'import', './export', '--dryRnu'],
            main,
            'cli',
        );

        expect(issue?.commandPath).toBe('cli corpus import');
        expect(issue?.suggestion).toBe('dryRun');
        if (issue === null) throw new Error('expected an unknown flag');
        expect(unknownFlagMessage(issue)).toContain('--dryRun');
    });

    it.each([
        ['--help', 'corpus'],
        ['-h', 'corpus'],
        ['--version', 'corpus'],
    ])('lets the builtin %s pass before a subcommand', async (flag, group) => {
        const issue = await findUnknownFlag(
            [flag, group, 'import'],
            main,
            'cli',
        );

        expect(issue).toBeNull();
    });

    it('passes a clean import command line', async () => {
        const issue = await findUnknownFlag(
            ['corpus', 'import', './export', '--dry-run', '--yes'],
            main,
            'cli',
        );

        expect(issue).toBeNull();
    });
});

describe('the tools group', () => {
    it('passes a clean doctor command line', async () => {
        await expect(
            findUnknownFlag(['tools', 'doctor'], main, 'cli'),
        ).resolves.toBeNull();
    });

    it('rejects a flag the doctor does not declare', async () => {
        const issue = await findUnknownFlag(
            ['tools', 'doctor', '--fix'],
            main,
            'cli',
        );

        expect(issue?.flag).toBe('--fix');
        expect(issue?.commandPath).toBe('cli tools doctor');
    });
});

describe('the accounts and content groups', () => {
    it.each([
        [['accounts', 'list']],
        [['accounts', 'add', '--email', 'a@example.org', '--name', 'A']],
        [['accounts', 'password', '--email', 'a@example.org']],
        [['accounts', 'remove', '--email', 'a@example.org']],
        [['content', 'import', './content', '--dry-run', '--yes']],
    ])('passes %j', async (rawArgs) => {
        await expect(findUnknownFlag(rawArgs, main, 'cli')).resolves.toBeNull();
    });

    it('refuses a password on the command line', async () => {
        const issue = await findUnknownFlag(
            ['accounts', 'add', '--email', 'a@example.org', '--password', 'x'],
            main,
            'cli',
        );

        expect(issue?.flag).toBe('--password');
        expect(issue?.commandPath).toBe('cli accounts add');
    });
});
