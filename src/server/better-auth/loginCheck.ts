import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';

import { HUMAN_TOKEN_HEADER } from '~/lib/site/humanCheck';
import { humanCheck } from '~/server/humanCheck';

const SIGN_IN_PATH = '/sign-in/email';

export const loginCheck = {
    hooks: {
        before: [
            {
                handler: createAuthMiddleware(async ({ request }) => {
                    if (!request) return;
                    const token = request.headers.get(HUMAN_TOKEN_HEADER) ?? '';
                    if ((await humanCheck(token, 'login')) === 'refused') {
                        throw new APIError('FORBIDDEN', {
                            message: 'The security check was not passed.',
                        });
                    }
                }),
                matcher: ({ path }) => path === SIGN_IN_PATH,
            },
        ],
    },
    id: 'login-check',
} satisfies BetterAuthPlugin;
