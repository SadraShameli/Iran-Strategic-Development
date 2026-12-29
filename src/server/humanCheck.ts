import 'server-only';
import { connection } from 'next/server';
import { z } from 'zod';

import { env } from '~/env';
import type { CheckedForm } from '~/lib/site/humanCheck';
import { captureError, FaultPlace } from '~/server/captureError';

const VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const LONGEST_TOKEN = 2048;
const LONGEST_WAIT_MS = 5000;
const UNABLE = new Set(['internal-error', 'invalid-input-secret']);

const answerSchema = z.object({
    action: z.string().optional(),
    'error-codes': z.array(z.string()).default([]),
    hostname: z.string().optional(),
    success: z.boolean(),
});

type Verdict = 'human' | 'refused' | 'unknown';

export async function humanCheck(
    token: string,
    form: CheckedForm,
): Promise<Verdict> {
    const secret = env.TURNSTILE_SECRET_KEY;
    if (secret === undefined) return 'human';
    if (token === '' || token.length > LONGEST_TOKEN) return 'refused';
    try {
        const answer = await ask(secret, token);
        const broken = answer['error-codes'].find((code) => UNABLE.has(code));
        if (broken !== undefined) {
            throw new Error(`Cloudflare answered ${broken}`);
        }
        return answer.success &&
            answer.action === form &&
            answer.hostname === new URL(env.BETTER_AUTH_URL).hostname
            ? 'human'
            : 'refused';
    } catch (error) {
        captureError(
            error,
            form === 'login' ? FaultPlace.Login : FaultPlace.Contact,
            'The security check could not be done',
        );
        return 'unknown';
    }
}

export async function requestedHumanCheckKey(): Promise<null | string> {
    await connection();
    return env.TURNSTILE_SITE_KEY ?? null;
}

async function ask(secret: string, token: string) {
    const response = await fetch(VERIFY, {
        body: JSON.stringify({ response: token, secret }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        signal: AbortSignal.timeout(LONGEST_WAIT_MS),
    });
    if (response.status >= 500) {
        throw new Error(`Cloudflare answered ${String(response.status)}`);
    }
    return answerSchema.parse(await response.json());
}
