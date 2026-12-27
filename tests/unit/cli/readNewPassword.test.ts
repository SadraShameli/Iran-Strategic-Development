import { PassThrough } from 'node:stream';

import { describe, expect, it } from 'vitest';

import { readNewPassword } from '~/cli/readNewPassword';

function terminal(isTTY: boolean) {
    const stdin = Object.assign(new PassThrough(), { isTTY });
    const shown: string[] = [];
    const stdout = {
        write: (text: string | Uint8Array): boolean => {
            shown.push(String(text));
            return true;
        },
    };
    return { shown, stdin, stdout };
}

describe('readNewPassword', () => {
    it('reads one line from a pipe without printing anything', async () => {
        const { shown, stdin, stdout } = terminal(false);
        stdin.end('correct horse battery\n');

        await expect(
            readNewPassword('Password', { stdin, stdout }),
        ).resolves.toBe('correct horse battery');
        expect(shown).toEqual([]);
    });

    it('asks twice in a terminal and never shows what is typed', async () => {
        const { shown, stdin, stdout } = terminal(true);
        stdin.write('correct horse battery\r');
        stdin.write('correct horse battery\r');

        await expect(
            readNewPassword('Password', { stdin, stdout }),
        ).resolves.toBe('correct horse battery');
        expect(shown.join('')).toBe('Password: \nType it again: \n');
    });

    it('refuses two different passwords', async () => {
        const { stdin, stdout } = terminal(true);
        stdin.write('correct horse battery\r');
        stdin.write('correct horse batteries\r');

        await expect(
            readNewPassword('Password', { stdin, stdout }),
        ).rejects.toThrow('not the same');
    });

    it('refuses an empty pipe', async () => {
        const { stdin, stdout } = terminal(false);
        stdin.end();

        await expect(
            readNewPassword('Password', { stdin, stdout }),
        ).rejects.toThrow('No password was given.');
    });
});
