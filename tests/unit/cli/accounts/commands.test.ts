import { runCommand } from 'citty';
import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import group from '~/cli/commands/accounts/group';
import { readNewPassword } from '~/cli/readNewPassword';
import type { AccountBook } from '~/server/access/AccountBook';

const PASSWORD = 'a long enough password';

const accounts = {
    add: vi.fn<AccountBook['add']>(() => Promise.resolve()),
    changePassword: vi.fn<AccountBook['changePassword']>(() =>
        Promise.resolve(),
    ),
    list: vi.fn<AccountBook['list']>(() => Promise.resolve([])),
    remove: vi.fn<AccountBook['remove']>(() => Promise.resolve()),
};

vi.hoisted(() => {
    vi.resetModules();
});

vi.mock('~/cli/commands/accounts/withAccounts', () => ({
    withAccounts: (work: (book: typeof accounts) => Promise<unknown>) =>
        work(accounts),
}));

vi.mock('~/cli/readNewPassword', () => ({
    readNewPassword: vi.fn(() => Promise.resolve(PASSWORD)),
}));

const printed: string[] = [];

beforeEach(() => {
    process.exitCode = 0;
    printed.length = 0;
    for (const stream of [process.stdout, process.stderr]) {
        vi.spyOn(stream, 'write').mockImplementation((chunk) => {
            printed.push(String(chunk));
            return true;
        });
    }
});

afterEach(() => {
    process.exitCode = 0;
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

afterAll(() => {
    vi.doUnmock('~/cli/commands/accounts/withAccounts');
    vi.doUnmock('~/cli/readNewPassword');
    vi.resetModules();
});

describe('accounts', () => {
    it('adds an account with a tidied address and never prints the password', async () => {
        await runCommand(group, {
            rawArgs: [
                'add',
                '--email',
                ' Reader@Example.ORG ',
                '--name',
                ' Reader ',
            ],
        });

        expect(accounts.add).toHaveBeenCalledExactlyOnceWith({
            email: 'reader@example.org',
            name: 'Reader',
            password: PASSWORD,
        });
        expect(printed.join('')).toContain('reader@example.org can log in now');
        expect(printed.join('')).not.toContain(PASSWORD);
    });

    it.each([
        ['add', '--email', 'reader', '--name', 'Reader'],
        ['add', '--email', 'reader@example.org', '--name', ' '],
        ['password', '--email', 'reader'],
        ['remove', '--email', 'reader'],
    ])('refuses %s %s %s %s %s before asking anything', async (...rawArgs) => {
        await runCommand(group, { rawArgs });

        expect(process.exitCode).toBe(1);
        expect(readNewPassword).not.toHaveBeenCalled();
        expect(accounts.add).not.toHaveBeenCalled();
        expect(accounts.changePassword).not.toHaveBeenCalled();
        expect(accounts.remove).not.toHaveBeenCalled();
    });

    it('sets a new password without printing it', async () => {
        await runCommand(group, {
            rawArgs: ['password', '--email', 'reader@example.org'],
        });

        expect(accounts.changePassword).toHaveBeenCalledExactlyOnceWith(
            'reader@example.org',
            PASSWORD,
        );
        expect(printed.join('')).not.toContain(PASSWORD);
    });

    it('removes an account', async () => {
        await runCommand(group, {
            rawArgs: ['remove', '--email', 'reader@example.org'],
        });

        expect(accounts.remove).toHaveBeenCalledExactlyOnceWith(
            'reader@example.org',
        );
    });

    it('lists the accounts, or says there are none', async () => {
        await runCommand(group, { rawArgs: ['list'] });
        expect(printed.join('')).toContain('Nobody has an account yet');

        accounts.list.mockResolvedValueOnce([
            {
                createdAt: new Date('2026-12-24T10:00:00Z'),
                email: 'reader@example.org',
                name: 'Reader',
            },
        ]);
        await runCommand(group, { rawArgs: ['list'] });
        expect(printed.join('')).toContain(
            'reader@example.org  Reader  since 2026-12-24',
        );
    });
});
