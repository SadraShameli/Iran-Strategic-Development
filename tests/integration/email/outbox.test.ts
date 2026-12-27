import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { createElement } from 'react';
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    DAY_MS,
    HOUR_MS,
    MAIL_IS_LOST,
    MailDesk,
    MINUTE_MS,
    newMail,
    queueFor,
    RECEIVER,
    RULES,
    WORDS,
} from '~tests/stubs/mail-setup';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { mailList } from '~/server/email/mail-list';
import {
    forgetOldMail,
    sendDueMail,
    wakeMail,
} from '~/server/email/mail-sender';
import { mails, MailState, mailTally } from '~/server/email/mail-table';

const HOOK_TIMEOUT_MS = 180_000;
const isDockerReady = await ThrowawayPostgres.isAvailable();

describe.skipIf(!isDockerReady)('the outbox (needs Docker)', () => {
    let database: SampleDatabase;
    let desk: MailDesk;
    let queue = queueFor(RULES);

    beforeAll(async () => {
        database = await startEmptyDatabase();
    }, HOOK_TIMEOUT_MS);

    beforeEach(async () => {
        desk = await MailDesk.open(database.queries);
        queue = queueFor(RULES);
    });

    afterEach(async () => {
        await desk.fake.stop();
        await database.queries.delete(mails);
        await database.queries.delete(mailTally);
    });

    afterAll(async () => {
        await database.stop();
    });

    function add(...given: Parameters<typeof newMail<'login' | 'question'>>) {
        return queue.add(database.queries, newMail(...given));
    }

    function rows() {
        return database.queries
            .select()
            .from(mails)
            .orderBy(mails.createdAt, mails.rank);
    }

    async function onlyRow() {
        const [row] = await rows();
        if (row === undefined) throw new Error('No mail is kept.');
        return row;
    }

    async function cutOffBeforeAsking(): Promise<void> {
        const { body } = await onlyRow();
        desk.fake.answerWith({ isTaken: false, status: 401 });
        await sendDueMail(desk.sending);
        await database.queries.update(mails).set({
            body,
            nextTryAt: new Date(),
            reason: null,
            state: MailState.Sending,
        });
        desk.news.length = 0;
    }

    it('keeps a mail before it is sent, and nothing of it afterwards', async () => {
        await add('question', { replyTo: 'visitor@example.org' });
        const { id, state } = await onlyRow();

        expect(state).toBe(MailState.Waiting);
        await sendDueMail(desk.sending);

        expect(desk.fake.asked).toEqual([
            { body: expect.any(String) as string, key: id, token: 'lm_a' },
        ]);
        expect(desk.fake.delivered).toEqual([
            {
                from: 'Garden <garden@example.org>',
                headers: { 'Auto-Submitted': 'auto-generated' },
                html: expect.stringContaining(WORDS) as string,
                reply_to: ['visitor@example.org'],
                subject: 'Balcony',
                text: WORDS,
                to: [RECEIVER],
            },
        ]);
        expect(JSON.parse(desk.fake.asked[0]?.body ?? '')).toMatchObject({
            settings: { track_clicks: false, track_opens: false },
        });
        await expect(rows()).resolves.toEqual([]);
        await expect(
            database.queries.select().from(mailTally),
        ).resolves.toEqual([]);
        expect(desk.news).toEqual([]);
    });

    it('keeps no mail of a transaction that failed', async () => {
        await expect(
            database.queries.transaction(async (transaction) => {
                await queue.add(transaction, newMail('question'));
                throw new Error('undone');
            }),
        ).rejects.toThrow('undone');

        await expect(rows()).resolves.toEqual([]);
    });

    it('sends a message once, however often its button is pressed', async () => {
        const id = crypto.randomUUID();
        await add('question', { id });
        await add('question', { id });
        await sendDueMail(desk.sending);
        await add('question', { id });
        await sendDueMail(desk.sending);

        expect(desk.fake.asked).toHaveLength(2);
        expect(desk.fake.delivered).toHaveLength(1);
        await expect(rows()).resolves.toEqual([]);
    });

    it.each([
        ['the connection breaks after it was taken', { isBroken: true }],
        ['no answer comes in time', { afterMs: 11_000 }],
        ['the answer is unreadable', { body: 'no json', status: 200 }],
    ])(
        'asks again with the same key and words when %s, and sends once',
        async (_, answer) => {
            desk.fake.answerWith({ ...answer, isTaken: true });
            await add('question');
            await sendDueMail(desk.sending);
            await expect(onlyRow()).resolves.toMatchObject({
                state: MailState.Waiting,
                tries: 1,
            });
            await sendDueMail(desk.sending);
            expect(desk.fake.asked).toHaveLength(1);
            await expect
                .poll(() => desk.fake.isIdle, { timeout: 5000 })
                .toBe(true);

            desk.pass(MINUTE_MS);
            await sendDueMail(desk.sending);

            const [first, second] = desk.fake.asked;
            expect(second).toEqual(first);
            expect(desk.fake.delivered).toHaveLength(1);
            await expect(rows()).resolves.toEqual([]);
        },
    );

    it('keeps a mail of which Lettermint itself does not know what became, and says so', async () => {
        desk.fake.answerWith({ isTaken: false, status: 500 });
        await add('question');
        await sendDueMail(desk.sending);
        expect(desk.serious).toEqual([]);

        desk.pass(MINUTE_MS);
        await sendDueMail(desk.sending);
        desk.pass(DAY_MS);
        await sendDueMail(desk.sending);

        expect(desk.fake.asked).toHaveLength(2);
        const { body, id, state } = await onlyRow();
        expect(state).toBe(MailState.Doubtful);
        expect(body).toContain(WORDS);
        expect(desk.serious).toEqual([
            `Mail ${id} (question) may have been sent, nobody knows: status_409. Read it with the command "email show ${id}".`,
        ]);
    });

    it('never asks again once Lettermint has forgotten the key', async () => {
        desk.fake.answerWith({ isBroken: true, isTaken: true });
        await add('question');
        await sendDueMail(desk.sending);

        desk.pass(23 * HOUR_MS + MINUTE_MS);
        await sendDueMail(desk.sending);

        expect(desk.fake.asked).toHaveLength(1);
        await expect(onlyRow()).resolves.toMatchObject({
            reason: 'key_forgotten',
            state: MailState.Doubtful,
        });
        expect(desk.serious).toHaveLength(1);
    });

    it('does not ask another project about a mail that may have been sent', async () => {
        desk.fake.answerWith({ isBroken: true, isTaken: true });
        await add('question');
        await sendDueMail(desk.sending);
        const { settings } = desk.sending;

        desk.pass(MINUTE_MS);
        await sendDueMail({
            ...desk.sending,
            settings: { ...settings, token: 'lm_b' },
        });

        expect(desk.fake.asked).toHaveLength(1);
        await expect(onlyRow()).resolves.toMatchObject({
            reason: 'other_project',
            state: MailState.Doubtful,
        });
    });

    it('sends a waiting mail with the sender of today', async () => {
        desk.fake.answerWith({
            body: { errors: { from: ['unknown domain'] } },
            isTaken: false,
            status: 422,
        });
        await add('question');
        await sendDueMail(desk.sending);
        const { settings } = desk.sending;

        desk.pass(MINUTE_MS);
        await sendDueMail({
            ...desk.sending,
            settings: { ...settings, from: 'Orchard <orchard@example.org>' },
        });

        expect(desk.fake.delivered.map(({ from }) => from)).toEqual([
            'Orchard <orchard@example.org>',
        ]);
    });

    it('asks with the same words after a doubt, whoever the sender is by then', async () => {
        desk.fake.answerWith({ isBroken: true, isTaken: true });
        await add('question');
        await sendDueMail(desk.sending);
        const { settings } = desk.sending;

        desk.pass(MINUTE_MS);
        await sendDueMail({
            ...desk.sending,
            settings: { ...settings, from: 'Orchard <orchard@example.org>' },
        });

        const [first, second] = desk.fake.asked;
        expect(second).toEqual(first);
        expect(desk.fake.delivered.map(({ from }) => from)).toEqual([
            settings.from,
        ]);
        await expect(rows()).resolves.toEqual([]);
    });

    it('gives a mail its sender that was cut off before it had one', async () => {
        await add('question');
        await cutOffBeforeAsking();

        await sendDueMail(desk.sending);

        expect(desk.fake.delivered.map(({ from }) => from)).toEqual([
            desk.sending.settings.from,
        ]);
    });

    it('sends with a new key what surely was not sent with the old one', async () => {
        desk.fake.answerWith({ isTaken: false, status: 401 });
        await add('question');
        await sendDueMail(desk.sending);
        const { settings } = desk.sending;

        desk.pass(MINUTE_MS);
        await sendDueMail({
            ...desk.sending,
            settings: { ...settings, token: 'lm_b' },
        });

        expect(desk.fake.delivered).toHaveLength(1);
    });

    it.each([
        [401, undefined],
        [403, undefined],
        [404, undefined],
        [422, { errors: { from: ['unknown domain'] } }],
        [422, { error: { code: 'VALIDATION_ERROR', message: 'limit' } }],
    ])(
        'waits and tells at once when our own setup is wrong: %i %j',
        async (status, body) => {
            desk.fake.answerWith(
                { body, isTaken: false, status },
                { body, isTaken: false, status },
            );
            await add('question');
            await add('question');

            await sendDueMail(desk.sending);
            await sendDueMail(desk.sending);
            expect(desk.fake.asked).toHaveLength(1);
            await add('question');
            await sendDueMail(desk.sending);
            await sendDueMail(desk.sending);
            expect(desk.fake.asked).toHaveLength(2);
            expect(desk.news).toEqual([
                {
                    isSerious: true,
                    line: expect.stringContaining(
                        'refuses our own setup',
                    ) as string,
                },
            ]);
            await expect(rows()).resolves.toMatchObject([
                { state: MailState.Waiting },
                { state: MailState.Waiting },
                { state: MailState.Waiting },
            ]);

            desk.pass(MINUTE_MS);
            await sendDueMail(desk.sending);
            expect(desk.fake.delivered).toHaveLength(3);
            await expect(rows()).resolves.toEqual([]);
        },
    );

    it('tells of a wrong setup once, and sends within five minutes of its repair', async () => {
        desk.fake.answerWith(
            ...Array.from({ length: 40 }, () => ({
                isTaken: false,
                status: 403,
            })),
        );
        await add('question');
        for (let hour = 0; hour < 40; hour += 1) {
            desk.pass(HOUR_MS);
            await sendDueMail(desk.sending);
        }
        expect(desk.news).toHaveLength(1);
        expect(desk.serious).toHaveLength(1);
        expect(desk.fake.delivered).toEqual([]);

        desk.pass(5 * MINUTE_MS);
        await sendDueMail(desk.sending);
        expect(desk.fake.delivered).toHaveLength(1);
    });

    it('wakes everything that waits as soon as one mail is taken', async () => {
        const refused = { isTaken: false, status: 401 };
        desk.fake.answerWith(...Array.from({ length: 8 }, () => refused));
        await add('question', { subject: 'Old' });
        for (let time = 0; time < 8; time += 1) {
            await sendDueMail(desk.sending);
            desk.pass(HOUR_MS);
        }
        await add('question', { subject: 'New' });
        await database.queries.update(mails).set({
            nextTryAt: new Date(Date.now() + 30 * DAY_MS),
        });
        await add('question', { subject: 'Newest' });

        await sendDueMail(desk.sending);

        expect(desk.subjects.toSorted()).toEqual(['New', 'Newest', 'Old']);
    });

    it('waits with every mail as long as Lettermint asks, unless the site starts again', async () => {
        desk.fake.answerWith({
            headers: { 'retry-after': '7200' },
            isTaken: false,
            status: 429,
        });
        await add('question');
        await add('question');
        await add('login');
        await sendDueMail(desk.sending);

        desk.pass(HOUR_MS - MINUTE_MS);
        await sendDueMail(desk.sending);
        expect(desk.fake.asked).toHaveLength(1);

        await wakeMail(desk.sending);
        await sendDueMail(desk.sending);
        expect(desk.fake.delivered).toHaveLength(3);
        expect(desk.serious).toEqual([]);
    });

    it('waits without a doubt while Lettermint cannot be reached', async () => {
        await add('question');
        const { settings } = desk.sending;
        await sendDueMail({
            ...desk.sending,
            settings: { ...settings, url: 'http://127.0.0.1:1' },
        });

        await expect(onlyRow()).resolves.toMatchObject({
            doubtSince: null,
            reason: 'ECONNREFUSED',
            state: MailState.Waiting,
        });
    });

    it('lets no mail that is refused again and again hold up the others', async () => {
        desk.fake.refuseAlways('Unclear');
        await add('login', { subject: 'Unclear' });
        for (let place = 1; place <= 12; place += 1) {
            await add('question', { subject: `Question ${String(place)}` });
        }
        for (let time = 0; time < 24; time += 1) {
            await sendDueMail(desk.sending);
            desk.pass(5000);
        }

        expect(desk.subjects).toHaveLength(12);
        await expect(rows()).resolves.toMatchObject([
            { kind: 'login', state: MailState.Waiting },
        ]);
    });

    it.each([
        ['the connection broke', { isBroken: true, isTaken: false }],
        [
            'the answer was unreadable',
            { body: 'no json', isTaken: false, status: 200 },
        ],
        ['the program was cut off', null],
    ])(
        'never says "refused" of a mail that may have left when %s',
        async (_, answer) => {
            await add('question');
            if (answer === null) {
                await cutOffBeforeAsking();
            } else {
                desk.fake.answerWith(answer);
                await sendDueMail(desk.sending);
            }

            desk.fake.answerWith(MAIL_IS_LOST);
            desk.pass(MINUTE_MS);
            await sendDueMail(desk.sending);

            await expect(onlyRow()).resolves.toMatchObject({
                reason: 'status_422',
                state: MailState.Doubtful,
            });
            expect(desk.serious).toEqual([
                expect.stringContaining('may have been sent, nobody knows'),
            ]);
        },
    );

    it('ends only the mail that is wrong itself, keeps its text and tells', async () => {
        desk.fake.answerWith(MAIL_IS_LOST);
        await add('question', { subject: 'Wrong' });
        await add('question', { subject: 'Right' });
        await sendDueMail(desk.sending);

        expect(desk.subjects).toEqual(['Right']);
        await expect(onlyRow()).resolves.toMatchObject({
            body: expect.stringContaining(WORDS) as string,
            state: MailState.Refused,
        });
        expect(desk.serious).toHaveLength(1);
    });

    it('never tells who a mail is for or what it says', async () => {
        desk.fake.answerWith(
            { body: { message: RECEIVER }, isTaken: false, status: 403 },
            { body: WORDS, isTaken: false, status: 502 },
            MAIL_IS_LOST,
        );
        await add('question');
        for (let time = 0; time < 4; time += 1) {
            await sendDueMail(desk.sending);
            desk.pass(HOUR_MS);
        }

        expect(desk.news.length).toBeGreaterThan(1);
        const told = JSON.stringify(desk.news);
        expect(told).not.toMatch(/reader|garden|balcony|plant/iu);
    });

    it('does not send a link that is over, and forgets it', async () => {
        await add('login');
        desk.pass(HOUR_MS);
        await sendDueMail(desk.sending);

        expect(desk.fake.asked).toEqual([]);
        await expect(onlyRow()).resolves.toMatchObject({
            body: '',
            state: MailState.Late,
        });
        expect(desk.serious).toHaveLength(1);
    });

    it('empties a link that is over also while Lettermint asks to wait', async () => {
        desk.fake.answerWith({
            headers: { 'retry-after': '36000' },
            isTaken: false,
            status: 429,
        });
        await add('login');
        await add('question');
        await sendDueMail(desk.sending);

        desk.pass(HOUR_MS);
        await sendDueMail(desk.sending);

        expect(desk.fake.asked).toHaveLength(1);
        await expect(rows()).resolves.toMatchObject([
            { body: '', kind: 'login', state: MailState.Late },
            { kind: 'question', state: MailState.Waiting },
        ]);
    });

    it('takes no link away from a program that is still sending it', async () => {
        await add('login');
        desk.pass(HOUR_MS);
        await database.queries.update(mails).set({
            nextTryAt: new Date(Date.now() + 2 * HOUR_MS),
            state: MailState.Sending,
            triedAt: new Date(),
        });

        await sendDueMail(desk.sending);

        await expect(onlyRow()).resolves.toMatchObject({
            state: MailState.Sending,
        });
    });

    it('does not say of a link that may have arrived that it was not sent', async () => {
        desk.fake.answerWith({ isBroken: true, isTaken: true });
        await add('login');
        await sendDueMail(desk.sending);

        desk.pass(HOUR_MS);
        await sendDueMail(desk.sending);

        const { body, id, state } = await onlyRow();
        expect({ body, state }).toEqual({
            body: '',
            state: MailState.Doubtful,
        });
        expect(desk.serious).toEqual([
            `Mail ${id} (login) may have been sent, nobody knows: too_late.`,
        ]);
    });

    it('sends first what somebody waits for', async () => {
        await add('question', { subject: 'Question 1' });
        await add('question', { subject: 'Question 2' });
        await add('login', { subject: 'Login' });

        await sendDueMail(desk.sending);

        expect(desk.subjects).toEqual(['Login', 'Question 1', 'Question 2']);
    });

    it('holds no connection while Lettermint thinks', async () => {
        const connection = postgres(database.url, { max: 1 });
        const { drizzle } = await import('drizzle-orm/postgres-js');
        desk.fake.answerWith({ afterMs: 1500, isTaken: true });
        await add('question');
        const sending = sendDueMail({
            ...desk.sending,
            db: drizzle(connection),
        });
        await expect
            .poll(() => desk.fake.asked.length, { timeout: 5000 })
            .toBe(1);
        const before = performance.now();
        await connection`select 1`;

        expect(performance.now() - before).toBeLessThan(700);
        await sending;
        await connection.end();
    });

    it('removes what was never sent after 28 days, not without a word', async () => {
        desk.fake.answerWith(MAIL_IS_LOST);
        await add('question');
        await sendDueMail(desk.sending);
        desk.news.length = 0;
        desk.pass(27 * DAY_MS);
        await forgetOldMail(desk.sending);
        await expect(rows()).resolves.toHaveLength(1);

        desk.pass(DAY_MS);
        await forgetOldMail(desk.sending);

        await expect(rows()).resolves.toEqual([]);
        expect(desk.serious).toEqual([
            expect.stringContaining('It was refused: status_422.'),
        ]);
    });

    it('tells of every mail it removes that was not merely late', async () => {
        desk.fake.answerWith({ isBroken: true, isTaken: true });
        await add('login');
        await sendDueMail(desk.sending);
        await add('login');
        desk.pass(HOUR_MS);
        await sendDueMail(desk.sending);
        await expect(rows()).resolves.toHaveLength(2);
        desk.news.length = 0;

        desk.pass(28 * DAY_MS);
        await forgetOldMail(desk.sending);

        await expect(rows()).resolves.toEqual([]);
        expect(desk.serious).toEqual([
            expect.stringContaining('It was doubtful: too_late.'),
        ]);
    });

    it('keeps no waiting mail longer than 28 days where nothing waits for room', async () => {
        await add('question');
        desk.pass(28 * DAY_MS);
        await forgetOldMail(desk.sending);

        await expect(rows()).resolves.toEqual([]);
        expect(desk.serious).toEqual([
            expect.stringContaining('is removed after 28 days'),
        ]);
    });

    describe('the list for the maintainer', () => {
        it('shows a failed mail, sends it again under a new key and removes it', async () => {
            const list = mailList(database.queries);
            desk.fake.answerWith(MAIL_IS_LOST, MAIL_IS_LOST);
            await add('question', { replyTo: 'visitor@example.org' });
            await sendDueMail(desk.sending);
            const { id } = await onlyRow();

            await expect(list.read(id)).resolves.toEqual({
                replyTo: ['visitor@example.org'],
                state: MailState.Refused,
                subject: 'Balcony',
                text: WORDS,
                to: [RECEIVER],
            });
            await expect(list.sendAgain(id)).resolves.toBe(true);
            await expect(onlyRow()).resolves.toMatchObject({
                reason: null,
                state: MailState.Waiting,
            });
            await sendDueMail(desk.sending);
            const again = await onlyRow();

            expect(again.id).not.toBe(id);
            expect(desk.fake.asked.map(({ key }) => key)).toEqual([
                id,
                again.id,
            ]);
            await expect(list.remove(again.id)).resolves.toBe(true);
            await expect(list.all()).resolves.toEqual([]);
        });

        it('sends no mail again whose text is gone', async () => {
            const list = mailList(database.queries);
            desk.fake.answerWith({ isBroken: true, isTaken: true });
            await add('login');
            await sendDueMail(desk.sending);
            desk.pass(HOUR_MS);
            await sendDueMail(desk.sending);
            const { id } = await onlyRow();

            await expect(list.sendAgain(id)).resolves.toBe(false);
            await expect(list.remove(id)).resolves.toBe(true);
        });

        it('keeps a mail that is repeated by hand as long as a new one', async () => {
            const list = mailList(database.queries);
            desk.fake.answerWith(MAIL_IS_LOST, { isTaken: false, status: 401 });
            await add('question');
            await sendDueMail(desk.sending);
            const { id } = await onlyRow();
            await database.queries
                .update(mails)
                .set({ createdAt: new Date(Date.now() - 40 * DAY_MS) });

            await list.sendAgain(id);
            await sendDueMail(desk.sending);
            await forgetOldMail(desk.sending);

            await expect(rows()).resolves.toHaveLength(1);
        });

        it('forgets every mail to somebody who is gone, whatever others wrote', async () => {
            const list = mailList(database.queries);
            await add('question');
            await add('login');
            await add('question', {
                content: createElement('p', {}, 'Zero \0 "to":["x"]'),
                to: 'other@example.org',
            });
            await database.queries
                .update(mails)
                .set({ body: '', state: MailState.Late })
                .where(eq(mails.kind, 'login'));

            await list.forgetReceiver(RECEIVER);

            await expect(rows()).resolves.toMatchObject([
                { kind: 'login' },
                { body: expect.stringContaining('other@') as string },
            ]);
        });

        it('leaves alone what is still on its way', async () => {
            const list = mailList(database.queries);
            await add('question');
            const { id } = await onlyRow();

            await expect(list.sendAgain(id)).resolves.toBe(false);
            await expect(list.remove(id)).resolves.toBe(false);
            await expect(list.read(crypto.randomUUID())).resolves.toBeNull();
        });
    });

    describe('the limits at the door', () => {
        const tight = {
            kinds: {
                login: { mostADay: 4, mostToOneAnHour: 2 },
                question: { mostADay: 9, mostToOneAnHour: 9 },
            },
            mostADay: 6,
        };

        it('hold for one receiver, for one kind and for all together', async () => {
            const narrow = queueFor(tight);
            const answers: boolean[] = [];
            const press = async (
                kind: 'login' | 'question',
                to: string,
            ): Promise<void> => {
                answers.push(
                    await narrow.add(
                        database.queries,
                        newMail(kind, { to: `${to}@example.org` }),
                    ),
                );
            };
            for (const to of ['a', 'A', 'a', 'b', 'c', 'd']) {
                await press('login', to);
            }
            for (const to of ['a', 'a', 'a']) await press('question', to);

            expect(answers).toEqual([
                true,
                true,
                false,
                true,
                true,
                false,
                true,
                true,
                false,
            ]);
            await expect(rows()).resolves.toHaveLength(6);
        });

        it('do not count a mail whose transaction or part of it was undone', async () => {
            const narrow = queueFor(tight);
            const { queries } = database;
            const undo = new Error('undone');
            await expect(
                queries.transaction(async (transaction) => {
                    await narrow.add(transaction, newMail('login'));
                    throw undo;
                }),
            ).rejects.toThrow('undone');
            await queries.transaction(async (transaction) => {
                await expect(
                    transaction.transaction(async (part) => {
                        await narrow.add(part, newMail('login'));
                        throw undo;
                    }),
                ).rejects.toThrow('undone');
                await expect(
                    narrow.add(transaction, newMail('login')),
                ).resolves.toBe(true);
            });
            await expect(rows()).resolves.toHaveLength(1);

            await expect(narrow.add(queries, newMail('login'))).resolves.toBe(
                true,
            );
            await expect(narrow.add(queries, newMail('login'))).resolves.toBe(
                false,
            );
        });

        it('count a mail whose transaction is still open', async () => {
            const narrow = queueFor(tight);
            const { queries } = database;
            await queries.transaction(async (transaction) => {
                await narrow.add(transaction, newMail('login'));
                await narrow.add(transaction, newMail('login'));

                await expect(
                    narrow.add(queries, newMail('login')),
                ).resolves.toBe(false);
                await expect(
                    narrow.add(transaction, newMail('login')),
                ).resolves.toBe(false);
            });
        });

        it('count a mail that was sent and is gone', async () => {
            const narrow = queueFor(tight);
            await narrow.add(database.queries, newMail('login'));
            await narrow.add(database.queries, newMail('login'));
            await sendDueMail(desk.sending);
            await expect(rows()).resolves.toEqual([]);

            await expect(
                narrow.add(database.queries, newMail('login')),
            ).resolves.toBe(false);
        });

        it('let a project send one more every few hours when a day is full', async () => {
            const wide = queueFor(RULES);
            const add = (most: number, withinMs: number) =>
                wide.add(database.queries, newMail('login'), [
                    { most, name: `reader in ${String(withinMs)}`, withinMs },
                ]);
            const ask = async () =>
                (await add(3, DAY_MS)) || (await add(1, 4 * HOUR_MS));
            const answers: boolean[] = [];
            vi.useFakeTimers({ toFake: ['Date'] });
            for (const hours of [0, 0, 0, 0, 0, 4, 0, 4]) {
                vi.setSystemTime(Date.now() + hours * HOUR_MS);
                answers.push(await ask());
            }
            vi.useRealTimers();

            expect(answers).toEqual([
                true,
                true,
                true,
                true,
                false,
                true,
                false,
                true,
            ]);
        });

        it('count a mail once, however often it is given', async () => {
            const narrow = queueFor(tight);
            const id = crypto.randomUUID();
            for (let time = 0; time < 2; time += 1) {
                await expect(
                    narrow.add(database.queries, newMail('login', { id })),
                ).resolves.toBe(true);
            }

            await expect(
                narrow.add(database.queries, newMail('login')),
            ).resolves.toBe(true);
            await expect(
                narrow.add(database.queries, newMail('login')),
            ).resolves.toBe(false);
        });

        it('do not count what could not be kept', async () => {
            const narrow = queueFor(tight);
            const closed = postgres(database.url, { max: 1 });
            const { drizzle } = await import('drizzle-orm/postgres-js');
            const db = drizzle(closed);
            await closed.end();
            for (let time = 0; time < 3; time += 1) {
                await expect(
                    narrow.add(db, newMail('login')),
                ).rejects.toThrow();
            }

            await expect(
                narrow.add(database.queries, newMail('login')),
            ).resolves.toBe(true);
        });
    });
});
