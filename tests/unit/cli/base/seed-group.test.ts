import { runCommand } from 'citty';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { seedGroup, seedsNamed } from '~/cli/base/seed-group';

const LOCAL = 'postgresql://postgres:password@localhost:5432/site';
const ran: string[] = [];
const close = vi.fn(async () => {
    ran.push('closed');
});
const SEEDS = ['iot:place', 'iot:sensor', 'plans'].map((name) => ({
    name,
    run: async () => {
        ran.push(name);
    },
}));

function seed(rawArgs: string[], url = LOCAL): Promise<unknown> {
    const group = seedGroup({
        close,
        databaseUrl: () => url,
        load: async () => SEEDS,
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

        expect(ran).toEqual([]);
        expect(told).toContain('No seed is called io.');
        expect(told).toContain('iot:place, iot:sensor, plans');
        expect(process.exitCode).toBe(1);
    });

    it('never fill a database on another computer by themselves', async () => {
        const far = 'postgresql://postgres:secret@db.example.org/site';
        await seed(['run', '--all'], far);

        expect(ran).toEqual([]);
        expect(told).toContain('db.example.org');
        expect(told).not.toContain('secret');

        await seed(['run', '--all', '--remote'], far);
        expect(ran).toContain('plans');
    });
});
