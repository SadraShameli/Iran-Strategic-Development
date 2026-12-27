import { z } from 'zod';

export const Fault = {
    Blocked: 'blocked',
    Mail: 'mail',
    Setup: 'setup',
    Trouble: 'trouble',
    Unknown: 'unknown',
} as const;

export type Fault = (typeof Fault)[keyof typeof Fault];

export interface LettermintSettings {
    readonly from: string;
    readonly token: string;
    readonly url: string;
}

export interface Refusal {
    readonly fault: Fault;
    readonly reason: string;
    readonly waitMs: number;
}

interface GivenSettings {
    readonly EMAIL_FROM?: string | undefined;
    readonly LETTERMINT_PROJECT_TOKEN?: string | undefined;
    readonly LETTERMINT_URL?: string | undefined;
    readonly NODE_ENV: string;
}

const LIVE_URL = 'https://api.lettermint.co/v1';
const OWN_COMPUTER = new Set(['127.0.0.1', '[::1]', 'localhost']);
const PATIENCE_MS = 10_000;
const LONGEST_WAIT_MS = 24 * 3_600_000;
const NEVER_CONNECTED = new Set(['EAI_AGAIN', 'ECONNREFUSED', 'ENOTFOUND']);
const STILL_RUNNING = 'concurrent_idempotent_requests';
const FIELD_OF_THE_MAIL = /^(?:headers|html|reply_to|subject|text|to)(?:\.|$)/u;

const takenSchema = z.object({ message_id: z.string().min(1) });
const conflictSchema = z.object({
    error: z.object({
        details: z.object({
            outcome_unknown: z.boolean(),
            reason: z.string(),
        }),
    }),
});
const wrongFieldsSchema = z.object({
    errors: z.record(z.string(), z.unknown()),
});

export async function askLettermint(
    { token, url }: LettermintSettings,
    { body, id }: { readonly body: string; readonly id: string },
): Promise<null | Refusal> {
    try {
        const response = await fetch(`${url}/send`, {
            body,
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': id,
                'x-lettermint-token': token,
            },
            method: 'POST',
            redirect: 'manual',
            signal: AbortSignal.timeout(PATIENCE_MS),
        });
        const told = jsonIn(await response.text());
        if (response.ok && takenSchema.safeParse(told).success) return null;
        return {
            fault: faultOf(response, told),
            reason: `status_${String(response.status)}`,
            waitMs: waitIn(response.headers.get('retry-after')),
        };
    } catch (error) {
        const reason = codeOf(error);
        const fault = NEVER_CONNECTED.has(reason)
            ? Fault.Trouble
            : Fault.Unknown;
        return { fault, reason, waitMs: 0 };
    }
}

export function lettermintSettings({
    EMAIL_FROM: from,
    LETTERMINT_PROJECT_TOKEN: token,
    LETTERMINT_URL: url = LIVE_URL,
    NODE_ENV,
}: GivenSettings): LettermintSettings | null {
    if (from === undefined || token === undefined) return null;
    const isSafe =
        NODE_ENV === 'production' || OWN_COMPUTER.has(new URL(url).hostname);
    return isSafe ? { from, token: token.trim(), url } : null;
}

function codeOf(error: unknown): string {
    let cause = error;
    while (cause instanceof Error) {
        if ('code' in cause && typeof cause.code === 'string') {
            return cause.code;
        }
        cause = cause.cause;
    }
    return error instanceof Error ? error.name : Fault.Unknown;
}

function faultOf({ ok, status }: Response, told: unknown): Fault {
    if (ok || status === 408 || status >= 500) return Fault.Unknown;
    if (status === 409)
        return isStillRunning(told) ? Fault.Unknown : Fault.Blocked;
    if (status === 413 || (status === 422 && isAboutTheMail(told))) {
        return Fault.Mail;
    }
    return status === 429 ? Fault.Trouble : Fault.Setup;
}

function isAboutTheMail(told: unknown): boolean {
    const { data } = wrongFieldsSchema.safeParse(told);
    const fields = Object.keys(data?.errors ?? {});
    return (
        fields.length > 0 &&
        fields.every((field) => FIELD_OF_THE_MAIL.test(field))
    );
}

function isStillRunning(told: unknown): boolean {
    const { data } = conflictSchema.safeParse(told);
    if (data === undefined) return true;
    const { outcome_unknown: isUnknown, reason } = data.error.details;
    return reason === STILL_RUNNING && !isUnknown;
}

function jsonIn(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function waitIn(retryAfter: null | string): number {
    const seconds = Number(retryAfter);
    return seconds > 0 ? Math.min(seconds * 1000, LONGEST_WAIT_MS) : 0;
}
