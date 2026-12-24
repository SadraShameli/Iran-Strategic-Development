'use client';

import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    createTRPCClient,
    httpBatchStreamLink,
    loggerLink,
    routerType,
} from '@trpc/client';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import { type ReactNode, useState } from 'react';
import SuperJSON from 'superjson';

import type { AppRouter } from '~/server/api/root';

import { createQueryClient } from './query-client';

const browserQueryClient: { current?: QueryClient } = {};
const getQueryClient = () => {
    if (typeof window === 'undefined') {
        return createQueryClient();
    }
    browserQueryClient.current ??= createQueryClient();

    return browserQueryClient.current;
};

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

export function TRPCReactProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const queryClient = getQueryClient();

    const [trpcClient] = useState(() =>
        createTRPCClient({
            links: [
                loggerLink({
                    enabled: (op) =>
                        process.env.NODE_ENV === 'development' ||
                        (op.direction === 'down' && op.result instanceof Error),
                }),
                httpBatchStreamLink({
                    headers: () => {
                        const headers = new Headers();
                        headers.set('x-trpc-source', 'nextjs-react');
                        return headers;
                    },
                    transformer: SuperJSON,
                    url: `${getBaseUrl()}/api/trpc`,
                }),
            ],
            router: routerType<AppRouter>(),
        }),
    );

    return (
        <QueryClientProvider client={queryClient}>
            <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
                {children}
            </TRPCProvider>
        </QueryClientProvider>
    );
}

function getBaseUrl() {
    if (typeof window !== 'undefined') return window.location.origin;
    return process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : `http://localhost:${process.env.PORT ?? 3000}`;
}
