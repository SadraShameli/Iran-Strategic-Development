import type { BetterAuthPlugin } from 'better-auth';

import { APIError, createAuthMiddleware } from 'better-auth/api';
import { createHash } from 'node:crypto';

import type { SessionLimit } from '~/server/better-auth/SessionLimit';

import { clientAddress } from '~/server/contact/clientAddress';

const SESSION_PATH = '/get-session';

export async function sessionKey(
    address: null | string,
    readSignedToken: () => Promise<false | null | string | undefined>,
): Promise<null | string> {
    const token = await readSignedToken();
    return token ? createHash('sha256').update(token).digest('hex') : address;
}

export function sessionRateLimit(limit: SessionLimit) {
    return {
        hooks: {
            before: [
                {
                    handler: createAuthMiddleware(async (context) => {
                        const { authCookies, rateLimit, secret } =
                            context.context;
                        if (!context.request || !rateLimit.enabled) return;
                        const { name } = authCookies.sessionToken;
                        if (!context.getCookie(name)) return;
                        const key = await sessionKey(
                            clientAddress(context.request.headers),
                            () => context.getSignedCookie(name, secret),
                        );
                        if (key === null || limit.allows(key, Date.now())) {
                            return;
                        }
                        throw new APIError('TOO_MANY_REQUESTS', {
                            message: 'Too many session requests.',
                        });
                    }),
                    matcher: ({ path }) => path === SESSION_PATH,
                },
            ],
        },
        id: 'session-rate-limit',
    } satisfies BetterAuthPlugin;
}
