import { and, eq, inArray } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { z } from 'zod';

import { mails, MailState } from './mail-table.ts';

const OVER = [MailState.Doubtful, MailState.Refused];

const bodySchema = z.object({
    reply_to: z.array(z.string()).default([]),
    subject: z.string(),
    text: z.string(),
    to: z.array(z.string()),
});

export function mailList(
    db: Pick<PgDatabase<PgQueryResultHKT>, 'delete' | 'select' | 'update'>,
) {
    const { body, createdAt, id: number, kind, reason, state, tries } = mails;
    const failed = (id: string) => and(eq(number, id), inArray(state, OVER));
    const read = async (id: string) => {
        const [mail] = await db
            .select({ body, state })
            .from(mails)
            .where(eq(number, id));
        const words = readBody(mail?.body ?? '');
        if (mail === undefined || words === null) return null;
        const { reply_to: replyTo, subject, text, to } = words;
        return { replyTo, state: mail.state, subject, text, to };
    };
    return {
        all: () =>
            db
                .select({ createdAt, id: number, kind, reason, state, tries })
                .from(mails)
                .orderBy(createdAt),
        forgetReceiver: async (address: string) => {
            const kept = await db.select({ body, id: number }).from(mails);
            const theirs = kept.filter((mail) =>
                readBody(mail.body)?.to.includes(address),
            );
            await db.delete(mails).where(
                inArray(
                    number,
                    theirs.map(({ id }) => id),
                ),
            );
        },
        read,
        remove: async (id: string) => {
            const removed = await db
                .delete(mails)
                .where(failed(id))
                .returning({ id: number });
            return removed.length > 0;
        },
        sendAgain: async (id: string) => {
            if ((await read(id)) === null) return false;
            const again = await db
                .update(mails)
                .set({
                    createdAt: new Date(),
                    doubtSince: null,
                    id: crypto.randomUUID(),
                    nextTryAt: new Date(),
                    reason: null,
                    state: MailState.Waiting,
                    tries: 0,
                })
                .where(failed(id))
                .returning({ id: number });
            return again.length > 0;
        },
    };
}

function readBody(body: string) {
    return body === '' ? null : bodySchema.parse(JSON.parse(body));
}
