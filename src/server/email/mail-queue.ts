import { sql } from 'drizzle-orm';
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
const WRITTEN_BY = sql<string>`((pg_current_xact_id()::text::bigint >> 32 << 32) + xmin::text::bigint)::text`;
const WAS_UNDONE = sql`case when id::xid8 < pg_snapshot_xmax(pg_current_snapshot()) then pg_xact_status(id::xid8) = 'aborted' end`;

export interface NewMail<Kind extends string> {
    readonly content: ReactElement;
    readonly headers?: Readonly<Record<string, string>>;
    readonly id?: string | undefined;
    readonly kind: Kind;
    readonly replyTo?: string;
    readonly subject: string;
    readonly to: string;
}

type MailDatabase = Pick<PgDatabase<PgQueryResultHKT>, 'insert' | 'select'>;

interface Place {
    readonly endsAt: number;
    readonly giveBack: () => void;
    readonly writtenBy: string;
}

export class MailQueue<Kind extends string> {
    readonly #limit = new MailLimit();
    #places: readonly Place[] = [];
    readonly #rules: MailRules<Kind>;

    constructor(rules: MailRules<Kind>) {
        this.#rules = rules;
    }

    async #giveBackUndone(db: MailDatabase): Promise<void> {
        const ids = this.#places.map(({ writtenBy }) => sql`(${writtenBy})`);
        if (ids.length === 0) return;
        const undone = await db
            .select({ writtenBy: sql<string>`id` })
            .from(sql`(values ${sql.join(ids, sql`, `)}) as written (id)`)
            .where(WAS_UNDONE);
        const gone = new Set(undone.map(({ writtenBy }) => writtenBy));
        for (const { giveBack, writtenBy } of this.#places) {
            if (gone.has(writtenBy)) giveBack();
        }
    }

    async #take(
        db: MailDatabase,
        shares: readonly Share[],
        now: number,
    ): Promise<(() => void) | null> {
        const giveBack = this.#limit.take(shares, now);
        if (giveBack !== null) return giveBack;
        await this.#giveBackUndone(db);
        return this.#limit.take(shares, now);
    }

    async add(
        db: MailDatabase,
        mail: NewMail<Kind>,
        shares: readonly Share[] = [],
    ): Promise<boolean> {
        const { id = crypto.randomUUID(), kind, to } = mail;
        const { kinds, mostADay: mostOfAll } = this.#rules;
        const { mostADay, mostToOneAnHour, usefulForMs } = kinds[kind];
        const now = Date.now();
        const all = [
            ...shares,
            {
                most: mostToOneAnHour,
                name: `${kind} to ${to.toLowerCase()}`,
                withinMs: HOUR_MS,
            },
            { most: mostADay, name: kind, withinMs: DAY_MS },
            { most: mostOfAll, name: 'every mail', withinMs: DAY_MS },
        ];
        const giveBack = await this.#take(db, all, now);
        if (giveBack === null) return false;
        try {
            const createdAt = new Date(now);
            const [written] = await db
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
                .onConflictDoNothing()
                .returning({ by: WRITTEN_BY });
            this.#places = this.#places.filter(({ endsAt }) => endsAt > now);
            if (written === undefined) {
                giveBack();
            } else {
                const longestMs = Math.max(
                    ...all.map(({ withinMs }) => withinMs),
                );
                this.#places = [
                    ...this.#places,
                    {
                        endsAt: now + longestMs,
                        giveBack,
                        writtenBy: written.by,
                    },
                ];
            }
            return true;
        } catch (error) {
            giveBack();
            throw error;
        }
    }
}

async function bodyOf({
    content,
    headers,
    replyTo,
    subject,
    to,
}: NewMail<string>): Promise<string> {
    const { html, text } = await renderMail(content);
    return JSON.stringify({
        headers: { ...FROM_A_MACHINE, ...headers },
        html,
        ...(replyTo !== undefined && { reply_to: [replyTo] }),
        settings: NOT_FOLLOWED,
        subject,
        text,
        to: [to],
    });
}
