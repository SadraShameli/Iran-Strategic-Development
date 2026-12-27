import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

import type { MailRules } from './mail-rules.ts';
import { mails, MailState, mailTally } from './mail-table.ts';

const DAY_MS = 24 * 3_600_000;
export const MONTH_DAYS = 31;
const ALMOST = 0.8;

const HELD_BACK = 'budget';

type MailDatabase = Pick<
    PgDatabase<PgQueryResultHKT>,
    'delete' | 'insert' | 'select' | 'update'
>;
type Used = ReadonlyMap<string, number>;

export async function countMail(
    db: MailDatabase,
    { budget }: MailRules,
    kind: string,
    at: Date,
): Promise<null | string> {
    if (budget === undefined) return null;
    await db
        .insert(mailTally)
        .values({ day: dayOf(at), kind, sent: 1 })
        .onConflictDoUpdate({
            set: { sent: sql`${mailTally.sent} + 1` },
            target: [mailTally.day, mailTally.kind],
        });
    const { month } = await usedUntil(db, at);
    const { mostAMonth } = budget;
    return totalOf(month) === Math.ceil(ALMOST * mostAMonth)
        ? `The budget for mail is almost used up: ${String(totalOf(month))} of ${String(mostAMonth)} in ${String(MONTH_DAYS)} days.`
        : null;
}

export async function forgetOldTally(
    db: MailDatabase,
    at: Date,
): Promise<void> {
    await db.delete(mailTally).where(lt(mailTally.day, firstDayOf(at)));
}

export async function kindsWithoutRoom(
    db: MailDatabase,
    { budget, kinds }: MailRules,
    at: Date,
): Promise<readonly string[]> {
    if (budget === undefined) return [];
    const { day, month } = await usedUntil(db, at);
    const { mostADay, mostAMonth } = budget;
    return Object.entries(kinds)
        .filter(
            ([kind, { canWait = false, mostAMonth: ceiling = mostAMonth }]) =>
                (month.get(kind) ?? 0) >= ceiling ||
                !hasRoom(kinds, kind, month, mostAMonth) ||
                (canWait && !hasRoom(kinds, kind, day, mostADay)),
        )
        .map(([kind]) => kind);
}

export async function markHeldBack(
    db: MailDatabase,
    kinds: readonly string[],
): Promise<readonly string[]> {
    if (kinds.length === 0) return [];
    const isWaiting = and(
        eq(mails.state, MailState.Waiting),
        inArray(mails.kind, [...kinds]),
    );
    const waiting = await db
        .select({ kind: mails.kind, reason: mails.reason })
        .from(mails)
        .where(isWaiting);
    const known = new Set(
        waiting
            .filter(({ reason }) => reason === HELD_BACK)
            .map(({ kind }) => kind),
    );
    if (waiting.every(({ reason }) => reason === HELD_BACK)) return [];
    await db.update(mails).set({ reason: HELD_BACK }).where(isWaiting);
    return [...new Set(waiting.map(({ kind }) => kind))].filter(
        (kind) => !known.has(kind),
    );
}

function dayOf(at: Date): string {
    return at.toISOString().slice(0, 10);
}

function firstDayOf(at: Date): string {
    return dayOf(new Date(at.getTime() - (MONTH_DAYS - 1) * DAY_MS));
}

function hasRoom(
    kinds: MailRules['kinds'],
    kind: string,
    used: Used,
    most: number,
): boolean {
    const keptForOthers = Object.entries(kinds)
        .filter(([other]) => other !== kind)
        .map(([other, { share = 0 }]) =>
            Math.max(0, Math.floor(share * most) - (used.get(other) ?? 0)),
        );
    return totalOf(used) + sumOf(keptForOthers) < most;
}

function sumOf(numbers: Iterable<number>): number {
    let sum = 0;
    for (const number of numbers) sum += number;
    return sum;
}

function totalOf(used: Used): number {
    return sumOf(used.values());
}

async function usedUntil(
    db: MailDatabase,
    at: Date,
): Promise<{ readonly day: Used; readonly month: Used }> {
    const rows = await db
        .select()
        .from(mailTally)
        .where(gte(mailTally.day, firstDayOf(at)));
    const day = new Map<string, number>();
    const month = new Map<string, number>();
    for (const row of rows) {
        month.set(row.kind, (month.get(row.kind) ?? 0) + row.sent);
        if (row.day === dayOf(at)) day.set(row.kind, row.sent);
    }
    return { day, month };
}
