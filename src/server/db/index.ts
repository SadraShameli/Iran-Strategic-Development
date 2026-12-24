import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '~/env';

import * as schema from './schema';

declare global {
    var databaseConnection: postgres.Sql | undefined;
}

export type Queries = Pick<Database, keyof Database>;

type Database = PostgresJsDatabase<typeof schema>;

const connection = sharedConnection();

export const db = drizzle(connection, { schema });

export async function closeDatabase(): Promise<void> {
    await connection.end();
}

function sharedConnection(): postgres.Sql {
    const databaseConnection =
        globalThis.databaseConnection ?? postgres(env.DATABASE_URL);
    Object.assign(globalThis, { databaseConnection });
    return databaseConnection;
}
