import { seedGroup } from '~/cli/base/seed-group';
import { DATABASE_PLACE } from '~/cli/databasePlace';

const group = seedGroup({
    ...DATABASE_PLACE,
    load: async () => {
        const { SEEDS } = await import('~/server/db/seeds');
        return SEEDS;
    },
});

export default group;
