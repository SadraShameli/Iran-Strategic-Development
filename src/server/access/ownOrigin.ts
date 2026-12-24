import 'server-only';

import { env } from '~/env';
import { isOwnOrigin } from '~/lib/book/localAccess';

export function isFromOwnPages(request: Request, origin: string): boolean {
    return env.NODE_ENV === 'development'
        ? isOwnOrigin(origin, request.headers.get('host'), request.url)
        : origin === new URL(env.BETTER_AUTH_URL).origin;
}
