import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

import { env } from '~/env';

import { grantSiteRole } from './siteRole';

const connection = postgres(env.DATABASE_URL, { max: 1, onnotice: ignore });

try {
    await migrate(drizzle(connection), { migrationsFolder: 'drizzle' });
    if (env.SITE_DATABASE_PASSWORD !== undefined) {
        await grantSiteRole(connection, env.SITE_DATABASE_PASSWORD);
    }
} finally {
    await connection.end();
}

function ignore(): void {
    return;
}
