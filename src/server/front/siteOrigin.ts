import 'server-only';

import { env } from '~/env';

export function siteOrigin(): URL {
    return new URL(env.BETTER_AUTH_URL);
}
