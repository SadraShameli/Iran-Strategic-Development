import { seedGroup } from '~/cli/base/seed-group';
import { env } from '~/env';

const group = seedGroup({
    close: async () => {
        const { closeDatabase } = await import('~/server/db');
        await closeDatabase();
    },
    databaseUrl: () => env.DATABASE_URL,
    load: async () => {
        const { SEEDS } = await import('~/server/db/seeds');
        return SEEDS;
    },
});

export default group;
