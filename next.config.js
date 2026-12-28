import { availableParallelism, totalmem } from 'node:os';

import { withSentryConfig } from '@sentry/nextjs/config';
import createNextIntlPlugin from 'next-intl/plugin';

import './src/env.js';

const FILES = [
    {
        destination: '/fa/:path',
        source: String.raw`/:path((?!(?:en|fa|nl)(?:/|$)|api/|_next/).*\..*)`,
    },
    ...['en', 'fa', 'nl'].map((locale) => ({
        destination: `/${locale}/:path`,
        source: String.raw`/${locale}/:path(.*\..*)`,
    })),
];

const LASTING_FONTS = [
    {
        headers: [
            {
                key: 'Cache-Control',
                value: 'public, max-age=31536000, immutable',
            },
        ],
        source: '/fonts/:path*',
    },
];

const ASKED_EACH_TIME = [
    {
        has: [{ key: 'next-router-segment-prefetch', type: 'header' }],
        headers: [
            {
                key: 'Cache-Control',
                value: 'public, max-age=0, must-revalidate',
            },
        ],
        source: '/:locale(en|nl)?/:page(contact|privacy)?',
    },
];

const MEMORY_PER_WORKER = 4 * 1024 ** 3;

const isProduction = process.env.NODE_ENV === 'production';
const workers = Math.min(
    availableParallelism(),
    Math.floor(totalmem() / MEMORY_PER_WORKER),
);

/**
@type {import("next").NextConfig}
*/
const config = {
    agentRules: false,
    cacheComponents: true,
    distDir: process.env.NEXT_DIST_DIR ?? '.next',
    experimental: {
        agentUpgrade: false,
        cpus: Math.max(1, workers),
        devMemoryThresholdRestart: false,
        isrFlushToDisk: false,
        staleTimes: { static: 30 },
        turbopackPluginRuntimeStrategy: 'childProcesses',
        turbopackRustReactCompiler: true,
    },
    headers: () => Promise.resolve([...ASKED_EACH_TIME, ...LASTING_FONTS]),
    images: { unoptimized: true },
    outputFileTracingExcludes: {
        'next-server': ['**/node_modules/@img/**', '**/node_modules/sharp/**'],
    },
    partialPrefetching: true,
    poweredByHeader: false,
    reactCompiler: true,
    rewrites: () => Promise.resolve({ afterFiles: FILES }),
    ...(!isProduction && { logging: { browserToTerminal: true } }),
    ...(process.env.NEXT_STANDALONE === '1' && { output: 'standalone' }),
};

const withNextIntl = createNextIntlPlugin({
    experimental: {
        messages: {
            format: 'json',
            locales: 'infer',
            path: './src/lib/i18n/messages',
            precompile: true,
        },
    },
    requestConfig: './src/lib/i18n/request.ts',
});

const reportsTo = process.env.NEXT_PUBLIC_SENTRY_DSN ?? '';

const nextConfig = withNextIntl({
    ...config,
    env: { NEXT_PUBLIC_SENTRY_DSN: reportsTo },
});

export default reportsTo === ''
    ? nextConfig
    : withSentryConfig(nextConfig, {
          buildTimeInstrumentation: false,
          release: { inject: false, setCommits: false },
          routeManifestInjection: false,
          sourcemaps: { delete: true },
          telemetry: false,
      });
