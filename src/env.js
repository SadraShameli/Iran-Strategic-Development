import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', '[::1]', 'localhost']);

const publicAddress = z.url().refine((address) => {
    if (!URL.canParse(address)) return false;
    const { hostname, href, origin, protocol } = new URL(address);
    return (
        href === `${origin}/` &&
        (protocol === 'https:' ||
            (protocol === 'http:' && LOOPBACK_HOSTNAMES.has(hostname)))
    );
}, 'Use the https address of the site without a path, such as https://book.example.org');

export const env = createEnv({
    client: {
        NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
    },

    createFinalSchema: (shape) =>
        z
            .object(shape)
            .refine(
                (settings) =>
                    !settings.TURNSTILE_SITE_KEY ===
                    !settings.TURNSTILE_SECRET_KEY,
                'Set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY, or neither',
            ),

    emptyStringAsUndefined: true,

    runtimeEnv: {
        BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
        BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
        DATABASE_URL: process.env.DATABASE_URL,
        EMAIL_FROM: process.env.EMAIL_FROM,
        LETTERMINT_PROJECT_TOKEN: process.env.LETTERMINT_PROJECT_TOKEN,
        LETTERMINT_URL: process.env.LETTERMINT_URL,
        NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
        NODE_ENV: process.env.NODE_ENV,
        SITE_DATABASE_PASSWORD: process.env.SITE_DATABASE_PASSWORD,
        TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
        TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY,
    },
    server: {
        BETTER_AUTH_SECRET:
            process.env.NODE_ENV === 'production'
                ? z.string().min(32)
                : z.string().optional(),
        BETTER_AUTH_URL:
            process.env.NODE_ENV === 'production'
                ? publicAddress
                : z.url().default('http://localhost:3100'),
        DATABASE_URL: z.url(),
        EMAIL_FROM: z.string().optional(),
        LETTERMINT_PROJECT_TOKEN: z.string().optional(),
        LETTERMINT_URL: z.url().optional(),
        NODE_ENV: z
            .enum(['development', 'test', 'production'])
            .default('development'),
        SITE_DATABASE_PASSWORD: z
            .string()
            .regex(
                /^[\da-z]{32,}$/iu,
                'Use letters and digits only, 32 or more',
            )
            .optional(),
        TURNSTILE_SECRET_KEY: z.string().optional(),
        TURNSTILE_SITE_KEY: z.string().optional(),
    },
    skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
