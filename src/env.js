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

    emptyStringAsUndefined: true,

    runtimeEnv: {
        BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
        BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
        CONTACT_FROM: process.env.CONTACT_FROM,
        DATABASE_URL: process.env.DATABASE_URL,
        NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
        NODE_ENV: process.env.NODE_ENV,
        RESEND_API_KEY: process.env.RESEND_API_KEY,
        SITE_DATABASE_PASSWORD: process.env.SITE_DATABASE_PASSWORD,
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
        CONTACT_FROM: z.string().optional(),
        DATABASE_URL: z.url(),
        NODE_ENV: z
            .enum(['development', 'test', 'production'])
            .default('development'),
        RESEND_API_KEY: z.string().optional(),
        SITE_DATABASE_PASSWORD: z
            .string()
            .regex(
                /^[\da-z]{32,}$/iu,
                'Use letters and digits only, 32 or more',
            )
            .optional(),
    },
    skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
