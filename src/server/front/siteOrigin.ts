import { connection } from 'next/server';
import 'server-only';

import { env } from '~/env';

export async function siteOrigin(): Promise<URL> {
    await connection();
    return new URL(env.BETTER_AUTH_URL);
}
