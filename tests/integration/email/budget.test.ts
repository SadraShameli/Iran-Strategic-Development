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
    DAY_MS,
    MAIL_IS_LOST,
    MailDesk,
    newMail,
    queueFor,
} from '~tests/stubs/mail-setup';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { mailList } from '~/server/email/mail-list';
import type { MailRules } from '~/server/email/mail-rules';
import { forgetOldMail, sendDueMail } from '~/server/email/mail-sender';
import { mails, MailState, mailTally } from '~/server/email/mail-table';

const HOOK_TIMEOUT_MS = 180_000;
const DOOR = { mostADay: 100, mostToOneAnHour: 100 };
const RULES = {
    budget: { mostADay: 4, mostAMonth: 10 },
    kinds: {
        order: { ...DOOR, share: 0.5 },
        login: { ...DOOR, share: 0.2, usefulForMs: DAY_MS / 24 },
        review: { ...DOOR, canWait: true, usefulForMs: 3 * DAY_MS },
    },
    mostADay: 1000,
} as const satisfies MailRules;
type Kind = keyof typeof RULES.kinds;

const isDockerReady = await ThrowawayPostgres.isAvailable();

describe.skipIf(!isDockerReady)('the budget for mail (needs Docker)', () => {
    let database: SampleDatabase;
    let desk: MailDesk;

    beforeAll(async () => {
        database = await startEmptyDatabase();
    }, HOOK_TIMEOUT_MS);

    beforeEach(async () => {
        const opened = await MailDesk.open(database.queries);
        desk = opened.with(RULES);
    });

    afterEach(async () => {
        await desk.fake.stop();
        await database.queries.delete(mails);
        await database.queries.delete(mailTally);
    });

    afterAll(async () => {
        await database.stop();
    });

    async function add(kind: Kind, count = 1): Promise<void> {
        const queue = queueFor<Kind>(RULES);
        for (let place = 0; place < count; place += 1) {
            await queue.add(
                database.queries,
                newMail<Kind>(kind, { subject: kind }),
            );
        }
    }

    function kept() {
        return database.queries.select().from(mails);
    }

    function sentOf(kind: Kind): number {
        return desk.subjects.filter((subject) => subject === kind).length;
    }

    async function used(kind: Kind, sent: number, daysAgo = 0): Promise<void> {
        const day = new Date(Date.now() - daysAgo * DAY_MS)
            .toISOString()
            .slice(0, 10);
        await database.queries.insert(mailTally).values({ day, kind, sent });
    }

    it('lets what can wait use only what is not kept for others', async () => {
        await add('review', 6);
        await sendDueMail(desk.sending);
        expect(sentOf('review')).toBe(2);

        await add('order', 7);
        await sendDueMail(desk.sending);
        expect(sentOf('order')).toBe(6);

        await add('login', 3);
        await sendDueMail(desk.sending);
        expect(sentOf('login')).toBe(2);
        expect(desk.fake.delivered).toHaveLength(10);
    });

    it('sends the most important first when there is not enough for all', async () => {
        await used('order', 5);
        await used('login', 2);
        await used('review', 1);
        await add('review', 2);
        await add('login', 1);
        await add('order', 1);

        await sendDueMail(desk.sending);

        expect(desk.subjects).toEqual(['order', 'login']);
    });

    it('lets what can wait go the next day, and what nobody can wait for at once', async () => {
        await used('review', 2);
        await used('order', 4);
        await add('review');
        await add('order');
        await sendDueMail(desk.sending);
        expect(desk.subjects).toEqual(['order']);

        desk.pass(DAY_MS);
        await sendDueMail(desk.sending);
        expect(desk.subjects).toEqual(['order', 'review']);
    });

    it('has room again as soon as an old day no longer counts', async () => {
        await used('order', 8, 30);
        await used('login', 2, 3);
        await add('order');
        await sendDueMail(desk.sending);
        expect(desk.subjects).toEqual([]);

        desk.pass(DAY_MS);
        await sendDueMail(desk.sending);
        expect(desk.subjects).toEqual(['order']);
        await forgetOldMail(desk.sending);
        await expect(
            database.queries.select().from(mailTally),
        ).resolves.toHaveLength(2);
    });

    it('shows what waits because of it, and tells of it once', async () => {
        await used('review', 3);
        await add('review', 2);
        await sendDueMail(desk.sending);
        await add('review', 2);
        await sendDueMail(desk.sending);
        await sendDueMail(desk.sending);

        expect(desk.serious).toEqual([
            'Mail (review) waits: its part of the budget is used up.',
        ]);
        await expect(mailList(database.queries).all()).resolves.toMatchObject(
            Array.from({ length: 4 }, () => ({
                reason: 'budget',
                state: MailState.Waiting,
                tries: 0,
            })),
        );
    });

    it('keeps a mail that waits for room until there must have been some', async () => {
        await used('order', 5);
        await used('login', 5);
        await add('order');
        await sendDueMail(desk.sending);

        desk.pass(30 * DAY_MS);
        await sendDueMail(desk.sending);
        await forgetOldMail(desk.sending);
        expect(desk.subjects).toEqual([]);

        desk.pass(DAY_MS);
        await sendDueMail(desk.sending);
        expect(desk.subjects).toEqual(['order']);
    });

    it('leaves time to read a mail that waited long and was refused then', async () => {
        await used('order', 10);
        await add('order');
        desk.pass(40 * DAY_MS);
        desk.fake.answerWith(MAIL_IS_LOST);
        await sendDueMail(desk.sending);
        await forgetOldMail(desk.sending);
        await expect(kept()).resolves.toMatchObject([
            { state: MailState.Refused },
        ]);

        desk.pass(28 * DAY_MS);
        await forgetOldMail(desk.sending);
        await expect(kept()).resolves.toEqual([]);
    });

    it('does not keep a mail for ever that never gets room', async () => {
        await add('order');
        desk.pass(58 * DAY_MS);
        await forgetOldMail(desk.sending);
        await expect(kept()).resolves.toHaveLength(1);

        desk.pass(DAY_MS);
        await forgetOldMail(desk.sending);
        await expect(kept()).resolves.toEqual([]);
        expect(desk.serious).toEqual([
            expect.stringContaining('is removed after 59 days'),
        ]);
    });

    it('counts a link that may have arrived before it was over', async () => {
        desk.fake.answerWith({ isBroken: true, isTaken: true });
        await add('login');
        await sendDueMail(desk.sending);
        desk.pass(DAY_MS / 24);
        await sendDueMail(desk.sending);

        await expect(
            database.queries.select().from(mailTally),
        ).resolves.toMatchObject([{ kind: 'login', sent: 1 }]);
    });

    it('stops a kind at its own ceiling, however much room there is', async () => {
        const own = desk.with({
            ...RULES,
            kinds: { order: DOOR, login: { ...DOOR, mostAMonth: 2 } },
        });
        await add('login', 3);
        await add('order', 3);
        await sendDueMail(own.sending);

        expect(sentOf('login')).toBe(2);
        expect(sentOf('order')).toBe(3);
        expect(own.serious).toEqual([
            'Mail (login) waits: its part of the budget is used up.',
        ]);
    });

    it('drops what has lost its meaning by then', async () => {
        await used('order', 10);
        await add('review');
        await sendDueMail(desk.sending);
        desk.news.length = 0;

        desk.pass(3 * DAY_MS);
        await sendDueMail(desk.sending);

        expect(desk.subjects).toEqual([]);
        await expect(
            database.queries.select().from(mails),
        ).resolves.toMatchObject([{ body: '', state: MailState.Late }]);
        expect(desk.news).toHaveLength(1);
        expect(desk.serious).toEqual([]);
    });

    it('warns once before it is used up', async () => {
        await used('order', 6);
        await add('order', 4);
        await sendDueMail(desk.sending);

        expect(desk.subjects).toHaveLength(2);
        expect(desk.serious).toEqual([
            'The budget for mail is almost used up: 8 of 10 in 31 days.',
            'Mail (order) waits: its part of the budget is used up.',
        ]);
    });

    it('waits and tells when Lettermint itself says that the month is used up', async () => {
        desk.fake.answerWith({
            body: { error: { code: 'VALIDATION_ERROR', message: 'limit' } },
            isTaken: false,
            status: 422,
        });
        await add('order');
        await sendDueMail(desk.sending);

        await expect(
            database.queries.select().from(mails),
        ).resolves.toMatchObject([{ state: MailState.Waiting }]);
        expect(desk.serious).toEqual([
            expect.stringContaining('the mails left this month'),
        ]);
    });
});
