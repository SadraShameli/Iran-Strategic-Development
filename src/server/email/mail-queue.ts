import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { ReactElement } from 'react';

import { MailLimit, type Share } from './mail-limit.ts';
import type { MailRules } from './mail-rules.ts';
import { mails, MailState } from './mail-table.ts';
import { renderMail } from './render-mail.ts';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const FROM_A_MACHINE = { 'Auto-Submitted': 'auto-generated' };
const NOT_FOLLOWED = { track_clicks: false, track_opens: false };

export interface NewMail<Kind extends string> {
    readonly content: ReactElement;
    readonly from: string;
    readonly headers?: Readonly<Record<string, string>>;
    readonly id?: string | undefined;
    readonly kind: Kind;
    readonly replyTo?: string;
    readonly subject: string;
    readonly to: string;
}

type Inserting = Pick<PgDatabase<PgQueryResultHKT>, 'insert'>;

export class MailQueue<Kind extends string> {
    readonly #limit = new MailLimit();
    readonly #rules: MailRules<Kind>;

    constructor(rules: MailRules<Kind>) {
        this.#rules = rules;
    }

    async add(
        db: Inserting,
        mail: NewMail<Kind>,
        shares: readonly Share[] = [],
    ): Promise<boolean> {
        const { id = crypto.randomUUID(), kind, to } = mail;
        const { kinds, mostADay: mostOfAll } = this.#rules;
        const { mostADay, mostToOneAnHour, usefulForMs } = kinds[kind];
        const now = Date.now();
        const giveBack = this.#limit.take(
            [
                ...shares,
                {
                    most: mostToOneAnHour,
                    name: `${kind} to ${to.toLowerCase()}`,
                    withinMs: HOUR_MS,
                },
                { most: mostADay, name: kind, withinMs: DAY_MS },
                { most: mostOfAll, name: 'every mail', withinMs: DAY_MS },
            ],
            now,
        );
        if (giveBack === null) return false;
        try {
            const createdAt = new Date(now);
            await db
                .insert(mails)
                .values({
                    body: await bodyOf(mail),
                    createdAt,
                    id,
                    kind,
                    nextTryAt: createdAt,
                    rank: Object.keys(kinds).indexOf(kind),
                    state: MailState.Waiting,
                    tries: 0,
                    usefulUntil:
                        usefulForMs === undefined
                            ? null
                            : new Date(now + usefulForMs),
                })
                .onConflictDoNothing();
            return true;
        } catch (error) {
            giveBack();
            throw error;
        }
    }
}

async function bodyOf({
    content,
    from,
    headers,
    replyTo,
    subject,
    to,
}: NewMail<string>): Promise<string> {
    const { html, text } = await renderMail(content);
    return JSON.stringify({
        from,
        headers: { ...FROM_A_MACHINE, ...headers },
        html,
        ...(replyTo !== undefined && { reply_to: [replyTo] }),
        settings: NOT_FOLLOWED,
        subject,
        text,
        to: [to],
    });
}
