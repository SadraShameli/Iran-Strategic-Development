import { runCommand } from 'citty';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { emailGroup } from '~/cli/base/email-group';

const ID = '58fe6d21-ce5c-430c-bfef-7a7c0f5e02a0';
const MAIL = {
    replyTo: ['visitor@example.org'],
    state: 'refused',
    subject: 'Balcony',
    text: 'Which plant?',
    to: ['author@example.org'],
};
const LISTED = {
    createdAt: new Date('2026-12-27T10:20:30Z'),
    id: ID,
    kind: 'contact',
    reason: 'status_422',
    state: 'refused',
    tries: 1,
};

const close = vi.fn<() => Promise<void>>();
const all = vi.fn<() => Promise<(typeof LISTED)[]>>();
const read = vi.fn<(id: string) => Promise<null | typeof MAIL>>();
const change = vi.fn<(id: string) => Promise<boolean>>();
const remove = vi.fn<(id: string) => Promise<boolean>>();
let told = '';

const LOCAL = 'postgresql://postgres:secret@localhost:5432/site';
const place = { isLive: false, url: LOCAL };

async function email(...rawArgs: string[]): Promise<string> {
    const group = emailGroup({
        close,
        databaseUrl: () => place.url,
        isLive: async () => place.isLive,
        open: async () => ({ all, read, remove, sendAgain: change }),
    });
    await runCommand(group, { rawArgs });
    return told;
}

beforeEach(() => {
    process.exitCode = 0;
    told = '';
    Object.assign(place, { isLive: false, url: LOCAL });
    close.mockReset().mockResolvedValue();
    all.mockReset().mockResolvedValue([LISTED]);
    read.mockReset().mockResolvedValue(MAIL);
    change.mockReset().mockResolvedValue(true);
    remove.mockReset().mockResolvedValue(true);
    for (const stream of [process.stdout, process.stderr]) {
        vi.spyOn(stream, 'write').mockImplementation((chunk) => {
            told += String(chunk);
            return true;
        });
    }
});

afterEach(() => {
    process.exitCode = 0;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('the commands for mail', () => {
    it('list what was not sent, without a word of it', async () => {
        await expect(email('list')).resolves.toBe(
            `${ID}  2026-12-27 10:20  contact  refused after 1 tries: status_422\n`,
        );
        expect(close).toHaveBeenCalledOnce();
    });

    it('say that nothing waits', async () => {
        all.mockResolvedValue([]);

        await expect(email('list')).resolves.toContain('Every mail was sent');
    });

    it('show one mail', async () => {
        await expect(email('show', ID)).resolves.toBe(
            'To: author@example.org\nAnswer to: visitor@example.org\nSubject: Balcony\n\nWhich plant?\n',
        );
    });

    it.each(['show', 'retry'])(
        '%s: refuse a number that no mail can have or has',
        async (command) => {
            await email(command, 'one');
            expect(read).not.toHaveBeenCalled();
            expect(told).toContain('no number of a mail');

            read.mockResolvedValue(null);
            await email(command, ID);
            expect(told).toContain('no text of such a mail');
            expect(process.exitCode).toBe(1);
        },
    );

    it('send a refused mail again', async () => {
        await expect(email('retry', ID)).resolves.toContain('sent again');
        expect(change).toHaveBeenCalledWith(ID);
    });

    it('send a mail that may have arrived again only when that is meant', async () => {
        read.mockResolvedValue({ ...MAIL, state: 'doubtful' });
        await expect(email('retry', ID)).resolves.toContain('--yes');
        expect(change).not.toHaveBeenCalled();
        expect(process.exitCode).toBe(1);

        await email('retry', ID, '--yes');
        expect(change).toHaveBeenCalledOnce();
    });

    it('remove a mail only when that is meant', async () => {
        await expect(email('remove', ID)).resolves.toContain('--yes');
        expect(remove).not.toHaveBeenCalled();

        await expect(email('remove', ID, '--yes')).resolves.toContain(
            'removed',
        );
    });

    describe.each([
        [
            'on another computer',
            { url: 'postgresql://postgres:secret@db.example.org/site' },
        ],
        [
            'that the end of the address names',
            { url: `${LOCAL}?host=db.example.org` },
        ],
        ['behind a tunnel on this computer', { isLive: true }],
    ])('with the live database %s', (_, given) => {
        beforeEach(() => {
            Object.assign(place, given);
        });

        it('change nothing unless that is meant', async () => {
            await email('retry', ID);
            await email('remove', ID, '--yes');

            expect(told).toContain('the live site. Add --live');
            expect(told).not.toContain('secret');
            expect(process.exitCode).toBe(1);
            expect(read).not.toHaveBeenCalled();
            expect(change).not.toHaveBeenCalled();
            expect(remove).not.toHaveBeenCalled();
            expect(close).toHaveBeenCalledTimes(2);

            await email('retry', ID, '--live');
            await email('remove', ID, '--yes', '--live');
            expect(change).toHaveBeenCalledOnce();
            expect(remove).toHaveBeenCalledOnce();
        });

        it('show what is there', async () => {
            await email('list');
            await expect(email('show', ID)).resolves.toContain('Which plant?');
            expect(process.exitCode).toBe(0);
        });

        it('work without a hurdle on the server itself', async () => {
            vi.stubEnv('NODE_ENV', 'production');

            await expect(email('retry', ID)).resolves.toContain('sent again');
            await expect(email('remove', ID, '--yes')).resolves.toContain(
                'removed',
            );
        });
    });

    it('say that a mail on its way is left alone', async () => {
        change.mockResolvedValue(false);

        await expect(email('retry', ID)).resolves.toContain(
            'Only a mail that failed',
        );
    });
});
