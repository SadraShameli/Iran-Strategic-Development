import { initTRPC } from '@trpc/server';
import superjson from 'superjson';
import { flattenError, ZodError } from 'zod';

import { auth } from '~/server/better-auth';
import { db } from '~/server/db';

export const createTRPCContext = async (opts: { headers: Headers }) => {
    const session = await auth.api.getSession({
        headers: opts.headers,
    });
    return {
        db,
        session,
        ...opts,
    };
};

const t = initTRPC.context<typeof createTRPCContext>().create({
    errorFormatter({ error, shape }) {
        return {
            ...shape,
            data: {
                ...shape.data,
                zodError:
                    error.cause instanceof ZodError
                        ? flattenError(error.cause)
                        : null,
            },
        };
    },
    transformer: superjson,
});

export const createCallerFactory = t.createCallerFactory;

export const createTRPCRouter = t.router;
