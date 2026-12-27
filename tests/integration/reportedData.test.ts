import { captureException, flush, getCurrentScope, init } from '@sentry/nextjs';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
import { ReportReceiver } from '~tests/stubs/ReportReceiver';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { DATABASE_TIMEOUT_MS } from '~tests/stubs/siteDatabase';

import { reportOptions } from '~/lib/observability/scrub';

const NAME = 'Noor';
const TEXT = 'متن پنهان کتاب';

let database: SampleDatabase;
let receiver: ReportReceiver;

beforeAll(async () => {
    [database, receiver] = await Promise.all([
        startEmptyDatabase(),
        ReportReceiver.start(),
    ]);
    init(reportOptions({ dsn: receiver.dsn, hasWords: true, program: 'web' }));
    await database.queries.execute(sql`
        create table reader (
            name text unique,
            note text check (length(note) < 5),
            page integer
        )`);
    await database.queries.execute(
        sql`insert into reader (name) values (${NAME})`,
    );
}, DATABASE_TIMEOUT_MS);

afterAll(async () => {
    getCurrentScope().setClient(undefined);
    await Promise.all([database.stop(), receiver.stop()]);
});

async function errorOf(work: () => unknown): Promise<unknown> {
    try {
        await work();
    } catch (error) {
        return error;
    }
    throw new Error('Nothing was refused.');
}

const refusals = [
    {
        kinds: ['PostgresError', 'Error'],
        code: '23505',
        name: 'a row that exists already',
        work: () =>
            database.queries.execute(
                sql`insert into reader (name) values (${NAME})`,
            ),
    },
    {
        kinds: ['PostgresError', 'Error'],
        code: '23514',
        name: 'a row that breaks a rule',
        work: () =>
            database.queries.execute(
                sql`insert into reader (note) values (${TEXT})`,
            ),
    },
    {
        kinds: ['PostgresError', 'Error'],
        code: '22P02',
        name: 'a value of another type',
        work: () =>
            database.queries.execute(
                sql`insert into reader (page) values (${NAME}::text::integer)`,
            ),
    },
    {
        kinds: ['ZodError'],
        code: undefined,
        name: 'a refused input',
        work: () =>
            z
                .strictObject({ page: z.number() })
                .parse({ [`${NAME} ${TEXT}`]: 1, page: NAME }),
    },
];

it.each(refusals)(
    'an error leaves with its kind and without its data: $name',
    async ({ code, kinds, work }) => {
        const before = receiver.errors.length;
        const refusal = await errorOf(work);
        captureException(refusal);
        captureException(
            new Error('The page was not saved', { cause: refusal }),
        );
        await flush(5000);
        const errors = (await receiver.errorsUntil(before + 2)).slice(before);
        const sent = JSON.stringify(errors);

        expect(errors).toMatchObject([
            { exception: { values: kinds.map((type) => ({ type })) } },
            {
                exception: {
                    values: [...kinds, 'Error'].map((type) => ({ type })),
                },
            },
        ]);
        for (const { tags } of errors) {
            expect(tags).toEqual({ program: 'web', ...(code && { code }) });
        }
        for (const secret of [NAME, TEXT, 'reader', 'not saved']) {
            expect(sent).not.toContain(secret);
        }
    },
);

it('keeps the words of an error that holds no data', async () => {
    const before = receiver.errors.length;
    captureException(new Error('The disk is full'));
    await flush(5000);
    const errors = await receiver.errorsUntil(before + 1);

    expect(errors.at(-1)).toMatchObject({
        exception: { values: [{ value: 'The disk is full' }] },
    });
});
