import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

import { env } from '~/env';
import { loginCheck } from '~/server/better-auth/loginCheck';
import { SessionLimit } from '~/server/better-auth/SessionLimit';
import { sessionRateLimit } from '~/server/better-auth/sessionRateLimit';
import { CLIENT_ADDRESS } from '~/server/clientAddressSource';
import { clientAddress } from '~/server/contact/clientAddress';
import { db } from '~/server/db';
import { describeError, withoutQuery } from '~/server/describeError';

const MINUTE_SECONDS = 60;
const DAY_SECONDS = 24 * 60 * MINUTE_SECONDS;
const LOGIN_WINDOW_SECONDS = 15 * MINUTE_SECONDS;
const LOGINS_PER_ADDRESS = 10;
const LOGINS_WITHOUT_ADDRESS = 100;
const SESSION_READS = 120;

export const auth = betterAuth({
    advanced: {
        ipAddress: CLIENT_ADDRESS,
    },
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(db, {
        provider: 'pg',
    }),
    disabledPaths: ['/update-user'],
    emailAndPassword: {
        disableSignUp: true,
        enabled: true,
        minPasswordLength: 12,
    },
    logger: {
        log: (level, message, ...details: unknown[]) => {
            const errors = details
                .filter((detail) => detail instanceof Error)
                .map((detail) => describeError(detail));
            console[level](
                `Login: ${[withoutQuery(message), ...errors].join(' ')}`,
            );
        },
    },
    onAPIError: { throw: true },
    plugins: [
        loginCheck,
        sessionRateLimit(
            new SessionLimit(SESSION_READS, MINUTE_SECONDS * 1000),
        ),
    ],
    rateLimit: {
        customRules: {
            '/get-session': false,
            '/sign-in/email': ({ headers }) => ({
                max:
                    clientAddress(headers) === null
                        ? LOGINS_WITHOUT_ADDRESS
                        : LOGINS_PER_ADDRESS,
                window: LOGIN_WINDOW_SECONDS,
            }),
        },
        storage: 'database',
    },
    secret: env.BETTER_AUTH_SECRET,
    session: {
        cookieCache: { enabled: false },
        disableSessionRefresh: true,
        expiresIn: 30 * DAY_SECONDS,
    },
});
