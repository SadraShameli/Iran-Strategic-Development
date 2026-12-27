import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';

import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import {
    MailDesk,
    MINUTE_MS,
    newMail,
    queueFor,
    RULES,
} from '~tests/stubs/mail-setup';
import {
    REPOSITORY,
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { mails } from '~/server/email/mail-table';

const HOOK_TIMEOUT_MS = 180_000;
const PROGRAM = path.join(REPOSITORY, 'tests', 'stubs', 'send-mail.ts');
const isDockerReady = await ThrowawayPostgres.isAvailable();

describe.skipIf(!isDockerReady)('two programs that send (needs Docker)', () => {
    let database: SampleDatabase;
    let desk: MailDesk;

    beforeAll(async () => {
        database = await startEmptyDatabase();
    }, HOOK_TIMEOUT_MS);

    beforeEach(async () => {
        desk = await MailDesk.open(database.queries);
    });

    afterEach(async () => {
        await desk.fake.stop();
        await database.queries.delete(mails);
    });

    afterAll(async () => {
        await database.stop();
    });

    async function add(count: number): Promise<void> {
        const queue = queueFor(RULES);
        for (let place = 1; place <= count; place += 1) {
            const subject = `Question ${String(place)}`;
            await queue.add(database.queries, newMail('question', { subject }));
        }
    }

    function startProgram(laterMs = 0) {
        return spawn('bun', [PROGRAM], {
            cwd: REPOSITORY,
            env: {
                ...process.env,
                DATABASE_URL: database.url,
                LATER_MS: String(laterMs),
                MAIL_URL: desk.fake.url,
            },
            stdio: ['ignore', 'inherit', 'inherit'],
        });
    }

    it('never take the same mail', async () => {
        await add(30);
        desk.fake.answerWith(
            ...Array.from({ length: 30 }, () => ({
                afterMs: 40,
                isTaken: true,
            })),
        );
        const programs = [startProgram(), startProgram(), startProgram()];
        const ends = await Promise.all(
            programs.map((program) => once(program, 'exit')),
        );

        expect(ends.map(([code]) => Number(code))).toEqual([0, 0, 0]);
        expect(desk.fake.asked).toHaveLength(30);
        expect(new Set(desk.subjects).size).toBe(30);
        await expect(database.queries.select().from(mails)).resolves.toEqual(
            [],
        );
    });

    it('send once when the first is killed in the middle', async () => {
        await add(1);
        desk.fake.answerWith({ afterMs: 3000, isTaken: true });
        const killed = startProgram();
        await expect
            .poll(() => desk.fake.delivered.length, { timeout: 20_000 })
            .toBe(1);
        const gone = once(killed, 'exit');
        killed.kill('SIGKILL');
        await gone;

        await once(startProgram(), 'exit');
        expect(desk.fake.asked).toHaveLength(1);
        await expect
            .poll(() => desk.fake.isIdle, { timeout: 10_000 })
            .toBe(true);
        await once(startProgram(2 * MINUTE_MS), 'exit');

        const [first, second] = desk.fake.asked;
        expect(second).toEqual(first);
        expect(desk.fake.delivered).toHaveLength(1);
        await expect(database.queries.select().from(mails)).resolves.toEqual(
            [],
        );
    });
});
