import createNextIntlPlugin from 'next-intl/plugin';

import './src/env.js';

const PERSIAN_PAGES = [
    { destination: '/fa', source: '/' },
    {
        destination: '/fa/:path',
        source: String.raw`/:path((?!(?:en|fa|nl)(?:/|$)|api/|_next/|.*\..*).+)`,
    },
];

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
    distDir: process.env.NEXT_DIST_DIR ?? '.next',
    experimental: { agentUpgrade: false },
    images: { unoptimized: true },
    outputFileTracingExcludes: {
        'next-server': ['**/node_modules/@img/**', '**/node_modules/sharp/**'],
    },
    poweredByHeader: false,
    rewrites: () =>
        Promise.resolve({
            afterFiles: FILES,
            beforeFiles: PERSIAN_PAGES,
        }),
    ...(process.env.NEXT_STANDALONE === '1' && { output: 'standalone' }),
};

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

const nextConfig = withNextIntl(config);

export default nextConfig;
