import { env } from '~/env';

export const DATABASE_PLACE = {
    close: async () => {
        const { closeDatabase } = await import('~/server/db');
        await closeDatabase();
    },
    databaseUrl: () => env.DATABASE_URL,
    isLive: async () => {
        const { hasSiteRole } = await import('~/server/db/siteRole');
        const { db } = await import('~/server/db');
        return hasSiteRole(db.$client);
    },
};
