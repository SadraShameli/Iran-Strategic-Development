import type { Config } from 'drizzle-kit';

import { env } from '~/env';

export default {
    dbCredentials: {
        url: env.DATABASE_URL,
    },
    dialect: 'postgresql',
    schema: './src/server/db/schema.ts',
    tablesFilter: [
        'iran_strategic_development_*',
        'user',
        'session',
        'account',
        'verification',
        'rate_limit',
    ],
} satisfies Config;
