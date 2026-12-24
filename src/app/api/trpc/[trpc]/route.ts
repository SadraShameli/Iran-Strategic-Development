import { fetchRequestHandler } from '@trpc/server/adapters/fetch';

import { memberOnly } from '~/app/api/memberOnly';
import { env } from '~/env';
import { appRouter } from '~/server/api/root';
import { createTRPCContext } from '~/server/api/trpc';

const createContext = async (req: Request) => {
    return createTRPCContext({
        headers: req.headers,
    });
};

const handler = memberOnly((req) =>
    fetchRequestHandler({
        createContext: () => createContext(req),
        endpoint: '/api/trpc',
        onError:
            env.NODE_ENV === 'development'
                ? ({ error, path = '<no-path>' }) => {
                      console.error(
                          `❌ tRPC failed on ${path}: ${error.message}`,
                      );
                  }
                : undefined,
        req,
        router: appRouter,
    }),
);

export { handler as GET, handler as POST };
