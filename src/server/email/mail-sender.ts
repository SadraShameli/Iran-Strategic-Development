import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

import {
    and,
    eq,
    gt,
    inArray,
    type InferSelectModel,
    lte,
    ne,
    notInArray,
    or,
    sql,
} from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

import {
    askLettermint,
    Fault,
    type LettermintSettings,
    type Refusal,
} from './lettermint.ts';
import {
    countMail,
    forgetOldTally,
    kindsWithoutRoom,
    markHeldBack,
} from './mail-budget.ts';
import type { MailRules } from './mail-rules.ts';
import { mails, MailState } from './mail-table.ts';

const LOOK_EVERY_MS = 5000;
const AFTER_A_PROBLEM_MS = 60_000;
const ATTEMPT_ENDS_MS = 60_000;
const FIRST_WAIT_MS = 30_000;
const LONGEST_WAIT_MS = 5 * 60_000;
const HOUR_MS = 3_600_000;
const KEY_IS_KNOWN_MS = 23 * HOUR_MS;
const KEPT_DAYS = 28;
const KEPT_MS = KEPT_DAYS * 24 * HOUR_MS;
const MARK_LENGTH = 16;
const RESULTS = {
    doubtful: 'may have been sent, nobody knows',
    late: 'comes too late and is not sent',
    refused: 'was not sent',
} as const satisfies Record<OverState, string>;

export interface MailNews {
    readonly isSerious: boolean;
    readonly line: string;
}

export interface MailSending {
    readonly db: Pick<
        PgDatabase<PgQueryResultHKT>,
        'delete' | 'insert' | 'select' | 'update'
    >;
    readonly now?: () => Date;
    readonly rules: MailRules;
    readonly settings: LettermintSettings;
    readonly tell: (news: MailNews) => void;
}

type Mail = InferSelectModel<typeof mails>;
type OverState = Exclude<MailState, 'sending' | 'waiting'>;

export async function forgetOldMail({
    db,
    now = present,
    tell,
}: MailSending): Promise<void> {
    const at = now();
    await forgetOldTally(db, at);
    const forgotten = await db
        .delete(mails)
        .where(
            and(
                ne(mails.state, MailState.Sending),
                lte(mails.createdAt, after(at, -KEPT_MS)),
            ),
        )
        .returning();
    for (const mail of forgotten.filter(({ body }) => body !== '')) {
        tell({
            isSerious: true,
            line: `${nameOf(mail)} is removed after ${String(KEPT_DAYS)} days. It was ${mail.state}: ${String(mail.reason)}.`,
        });
    }
}

export async function keepSending(
    sending: MailSending,
    onProblem: (error: unknown) => void,
): Promise<void> {
    let isAwake = false;
    for (;;) {
        let pause = LOOK_EVERY_MS;
        try {
            if (!isAwake) await wakeMail(sending);
            isAwake = true;
            await sendDueMail(sending);
            await forgetOldMail(sending);
        } catch (error) {
            onProblem(error);
            pause = AFTER_A_PROBLEM_MS;
        }
        await sleep(pause, undefined, { ref: false });
    }
}

export async function sendDueMail(sending: MailSending): Promise<void> {
    let isAwake = false;
    let isWorking = false;
    let mail = await claimMail(sending);
    while (mail !== undefined) {
        const answer = await sendOne(sending, mail);
        if (answer === 'sent') {
            if (!isAwake) await wakeMail(sending);
            isAwake = true;
            isWorking = true;
        } else if (answer !== 'over') {
            if (!isWorking || answer.waitMs > 0) {
                await pauseMail(sending, answer.waitMs);
                return;
            }
            isWorking = false;
        }
        mail = await claimMail(sending);
    }
}

export async function wakeMail({
    db,
    now = present,
}: MailSending): Promise<void> {
    const at = now();
    await db
        .update(mails)
        .set({ nextTryAt: at })
        .where(
            and(eq(mails.state, MailState.Waiting), gt(mails.nextTryAt, at)),
        );
}

function after(at: Date, ms: number): Date {
    return new Date(at.getTime() + ms);
}

async function claimMail({
    db,
    now = present,
    rules,
    settings,
    tell,
}: MailSending): Promise<Mail | undefined> {
    const at = now();
    const held = await kindsWithoutRoom(db, rules, at);
    for (const kind of await markHeldBack(db, held)) {
        tell({
            isSerious: true,
            line: `Mail (${kind}) waits: its part of the budget is used up.`,
        });
    }
    const wasCutOff = eq(mails.state, MailState.Sending);
    const due = db
        .select({ id: mails.id })
        .from(mails)
        .where(
            and(
                inArray(mails.state, [MailState.Sending, MailState.Waiting]),
                lte(mails.nextTryAt, at),
                or(
                    notInArray(mails.kind, [...held]),
                    lte(mails.usefulUntil, at),
                ),
            ),
        )
        .orderBy(mails.rank, mails.nextTryAt)
        .limit(1)
        .for('update', { skipLocked: true });
    const [mail] = await db
        .update(mails)
        .set({
            doubtSince: sql`case when ${wasCutOff} then coalesce(${mails.doubtSince}, ${mails.triedAt}) else ${mails.doubtSince} end`,
            nextTryAt: after(at, ATTEMPT_ENDS_MS),
            sentWith: sql`case when ${wasCutOff} or ${mails.doubtSince} is not null then ${mails.sentWith} else ${markOf(settings)} end`,
            state: MailState.Sending,
            triedAt: at,
            tries: sql`${mails.tries} + 1`,
        })
        .where(eq(mails.id, sql`${due}`))
        .returning();
    return mail;
}

async function count(
    { db, now = present, rules, tell }: MailSending,
    { kind }: Mail,
): Promise<void> {
    const line = await countMail(db, rules, kind, now());
    if (line !== null) tell({ isSerious: true, line });
}

async function endMail(
    sending: MailSending,
    mail: Mail,
    state: OverState,
    reason: string,
): Promise<void> {
    const { db, rules, tell } = sending;
    const isKept = mail.usefulUntil === null;
    await db
        .update(mails)
        .set({ reason, state, ...(!isKept && { body: '' }) })
        .where(heldBy(mail));
    if (state === MailState.Doubtful) await count(sending, mail);
    const place = isKept
        ? ` Read it with the command "email show ${mail.id}".`
        : '';
    const mayBeDropped = rules.kinds[mail.kind]?.canWait === true;
    tell({
        isSerious: state !== MailState.Late || !mayBeDropped,
        line: `${nameOf(mail)} ${RESULTS[state]}: ${reason}.${place}`,
    });
}

function heldBy({ id, tries }: Mail) {
    return and(
        eq(mails.id, id),
        eq(mails.state, MailState.Sending),
        eq(mails.tries, tries),
    );
}

async function isWaitingFor(
    db: MailSending['db'],
    reason: string,
): Promise<boolean> {
    const waiting = await db
        .select({ id: mails.id })
        .from(mails)
        .where(
            and(
                inArray(mails.state, [MailState.Sending, MailState.Waiting]),
                eq(mails.reason, reason),
            ),
        )
        .limit(1);
    return waiting.length > 0;
}

function markOf({ token, url }: LettermintSettings): string {
    return createHash('sha256')
        .update(`${url} ${token}`)
        .digest('hex')
        .slice(0, MARK_LENGTH);
}

function nameOf({ id, kind }: Mail): string {
    return `Mail ${id} (${kind})`;
}

async function pauseMail(
    { db, now = present }: MailSending,
    waitMs: number,
): Promise<void> {
    const nextTryAt = after(now(), Math.max(FIRST_WAIT_MS, waitMs));
    await db
        .update(mails)
        .set({ nextTryAt })
        .where(
            and(
                eq(mails.state, MailState.Waiting),
                lte(mails.nextTryAt, nextTryAt),
            ),
        );
}

function present(): Date {
    return new Date();
}

async function sendOne(
    sending: MailSending,
    mail: Mail,
): Promise<'over' | 'sent' | Refusal> {
    const { db, now = present, settings } = sending;
    const stop = stopBefore(mail, now(), markOf(settings));
    if (stop !== null) {
        await endMail(sending, mail, stop.state, stop.reason);
        return 'over';
    }
    const refusal = await askLettermint(settings, mail);
    if (refusal === null) {
        await db.delete(mails).where(heldBy(mail));
        await count(sending, mail);
        return 'sent';
    }
    const { fault, reason } = refusal;
    if (fault !== Fault.Blocked && fault !== Fault.Mail) {
        await tryLater(sending, mail, refusal);
        return refusal;
    }
    const isDoubtful = fault === Fault.Blocked || mail.doubtSince !== null;
    await endMail(
        sending,
        mail,
        isDoubtful ? MailState.Doubtful : MailState.Refused,
        reason,
    );
    return 'over';
}

function stopBefore(
    { doubtSince, sentWith, usefulUntil }: Mail,
    at: Date,
    mark: string,
): null | { readonly reason: string; readonly state: OverState } {
    if (usefulUntil !== null && usefulUntil <= at) {
        return { reason: 'too_late', state: MailState.Late };
    }
    if (doubtSince !== null && after(doubtSince, KEY_IS_KNOWN_MS) <= at) {
        return { reason: 'key_forgotten', state: MailState.Doubtful };
    }
    return sentWith === mark
        ? null
        : { reason: 'other_project', state: MailState.Doubtful };
}

async function tryLater(
    { db, now = present, tell }: MailSending,
    mail: Mail,
    { fault, reason, waitMs }: Refusal,
): Promise<void> {
    const ownWaitMs = Math.min(
        FIRST_WAIT_MS * 2 ** (mail.tries - 1),
        LONGEST_WAIT_MS,
    );
    const nextTryAt = after(now(), Math.max(ownWaitMs, waitMs));
    const isKnown = await isWaitingFor(db, reason);
    await db
        .update(mails)
        .set({
            nextTryAt,
            reason,
            state: MailState.Waiting,
            ...(fault === Fault.Unknown && {
                doubtSince: mail.doubtSince ?? mail.triedAt,
            }),
        })
        .where(heldBy(mail));
    if (isKnown) return;
    const isOurs = fault === Fault.Setup;
    const advice = isOurs
        ? ' Lettermint refuses our own setup: check the key, the sender, the domain and the mails left this month.'
        : '';
    tell({
        isSerious: isOurs,
        line: `${nameOf(mail)} waits and is tried again: ${reason}.${advice}`,
    });
}
