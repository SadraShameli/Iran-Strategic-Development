import type { Config } from 'drizzle-kit';

import { env } from '~/env';

export default {
    dbCredentials: {
        url: env.DATABASE_URL,
    },
    dialect: 'postgresql',
    schema: ['./src/server/db/schema.ts', './src/server/email/mail-table.ts'],
    tablesFilter: [
        'iran_strategic_development_*',
        'mail',
        'mail_tally',
        'user',
        'session',
        'account',
        'verification',
        'rate_limit',
    ],
} satisfies Config;
