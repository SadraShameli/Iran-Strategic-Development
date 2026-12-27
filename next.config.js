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

/**
@type {import("next").NextConfig}
*/
const config = {
    agentRules: false,
    cacheComponents: true,
    distDir: process.env.NEXT_DIST_DIR ?? '.next',
    experimental: {
        agentUpgrade: false,
        devMemoryThresholdRestart: false,
        isrFlushToDisk: false,
    },
    images: { unoptimized: true },
    outputFileTracingExcludes: {
        'next-server': ['**/node_modules/@img/**', '**/node_modules/sharp/**'],
    },
    partialPrefetching: true,
    poweredByHeader: false,
    reactCompiler: process.env.NODE_ENV === 'production',
    rewrites: () => Promise.resolve({ afterFiles: FILES }),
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

const nextConfig = withNextIntl(config);

export default nextConfig;
