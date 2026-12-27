import { toNextJsHandler } from 'better-auth/next-js';

import { safeAuthHandler } from '~/app/api/auth/safeAuthHandler';
import { memberOf } from '~/server/access/member';
import { auth } from '~/server/better-auth';

export const { GET, POST } = toNextJsHandler(
    safeAuthHandler(auth.handler, memberOf),
);
