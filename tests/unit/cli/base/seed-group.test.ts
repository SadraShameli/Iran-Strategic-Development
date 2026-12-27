import { runCommand } from 'citty';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { seedGroup, seedsNamed } from '~/cli/base/seed-group';

const LOCAL = 'postgresql://postgres:password@localhost:5432/site';
const ran: string[] = [];
const close = vi.fn(async () => {
    ran.push('closed');
});
const load = vi.fn(async () => SEEDS);
const SEEDS = ['iot:place', 'iot:sensor', 'plans'].map((name) => ({
    isForLive: name === 'plans',
    name,
    run: async () => {
        ran.push(name);
    },
}));

function seed(
    rawArgs: string[],
    { isLive = false, url = LOCAL } = {},
): Promise<unknown> {
    const group = seedGroup({
        close,
        databaseUrl: () => url,
        isLive: async () => isLive,
        load,
    });
    return runCommand(group, { rawArgs });
}

describe('the seeds', () => {
    let told = '';

    beforeEach(() => {
        process.exitCode = 0;
        ran.length = 0;
        told = '';
        const tell = (text: string | Uint8Array): boolean => {
            told += String(text);
            return true;
        };
        vi.spyOn(process.stderr, 'write').mockImplementation(tell);
        vi.spyOn(process.stdout, 'write').mockImplementation(tell);
    });

    afterEach(() => {
        process.exitCode = 0;
        vi.restoreAllMocks();
    });

    it('all run in their order, and the database is closed after them', async () => {
        await seed(['run', '--all']);

        expect(ran).toEqual(['iot:place', 'iot:sensor', 'plans', 'closed']);
    });

    it('run by name or by group', async () => {
        await seed(['run', 'iot']);

        expect(ran).toEqual(['iot:place', 'iot:sensor', 'closed']);
        expect(seedsNamed(SEEDS, ['plans'])).toEqual([SEEDS[2]]);
    });

    it('names what is there when a name is wrong', async () => {
        await seed(['run', 'io']);

        expect(ran).toEqual(['closed']);
        expect(told).toContain('No seed is called io.');
        expect(told).toContain('iot:place, iot:sensor, plans');
        expect(process.exitCode).toBe(1);
    });

    it('asks where the database is before it loads a seed', async () => {
        load.mockClear();
        await seed(['run'], { isLive: true });

        expect(told).toContain('meant for it run there, with --live');
        expect(load).not.toHaveBeenCalled();
    });

    it.each([
        [
            'on another computer',
            { url: 'postgresql://postgres:secret@db.example.org/site' },
        ],
        [
            'that the end of the address names',
            {
                url: 'postgresql://postgres:secret@localhost/site?host=db.example.org',
            },
        ],
        ['behind a tunnel on this computer', { isLive: true }],
    ])('leave the live database %s alone', async (_, place) => {
        await seed(['run', '--all'], place);
        expect(told).toContain('meant for it run there, with --live');
        await seed(['run', 'iot', '--live'], place);
        expect(told).toContain('never on the live site: iot:place, iot:sensor');
        await seed(['run', '--all', '--live'], place);

        expect(ran.filter((name) => name !== 'closed')).toEqual([]);
        expect(told).not.toContain('secret');

        await seed(['run', 'plans', '--live'], place);
        expect(ran).toContain('plans');
    });
});
