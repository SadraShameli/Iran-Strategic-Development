import {
    date,
    integer,
    pgTable,
    primaryKey,
    text,
    timestamp,
    uuid,
} from 'drizzle-orm/pg-core';

export const MailState = {
    Doubtful: 'doubtful',
    Late: 'late',
    Refused: 'refused',
    Sending: 'sending',
    Waiting: 'waiting',
} as const;

export type MailState = (typeof MailState)[keyof typeof MailState];

export const mails = pgTable('mail_outbox', {
    body: text('body').notNull(),
    createdAt: moment('created_at').notNull(),
    doubtSince: moment('doubt_since'),
    id: uuid('id').primaryKey(),
    kind: text('kind').notNull(),
    nextTryAt: moment('next_try_at').notNull(),
    rank: integer('rank').notNull(),
    reason: text('reason'),
    sentWith: text('sent_with'),
    state: text('state').$type<MailState>().notNull(),
    triedAt: moment('tried_at'),
    tries: integer('tries').notNull(),
    usefulUntil: moment('useful_until'),
});

export const mailTally = pgTable(
    'mail_tally',
    {
        day: date('day').notNull(),
        kind: text('kind').notNull(),
        sent: integer('sent').notNull(),
    },
    (t) => [primaryKey({ columns: [t.day, t.kind] })],
);

function moment(name: string) {
    return timestamp(name, { withTimezone: true });
}
