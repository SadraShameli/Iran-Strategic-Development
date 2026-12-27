import { defineConfig } from 'vitest/config';

const BOOK_BUILD_TIMEOUT_MS = 120_000;
const UNREACHABLE_DATABASE = 'postgresql://nobody@127.0.0.1:1/nowhere';

const config = defineConfig({
    resolve: {
        alias: [
            { find: /^server-only$/u, replacement: stub('server-only') },
            {
                find: /^~\/server\/better-auth$/u,
                replacement: stub('betterAuth'),
            },
            {
                find: /^~\//u,
                replacement: new URL('src/', import.meta.url).pathname,
            },
            {
                find: /^~tests\//u,
                replacement: new URL('tests/', import.meta.url).pathname,
            },
        ],
    },
    test: {
        allowOnly: false,
        env: {
            BETTER_AUTH_URL: 'http://localhost:3000',
            DATABASE_URL: UNREACHABLE_DATABASE,
            TZ: 'UTC',
        },
        exclude: ['**/node_modules/**', '**/.next/**'],
        projects: [
            {
                extends: true,
                test: {
                    environment: 'node',
                    include: ['tests/unit/**/*.test.ts'],
                    name: 'unit',
                },
            },
            {
                extends: true,
                test: {
                    environment: 'happy-dom',
                    include: ['tests/unit/**/*.dom.test.tsx'],
                    name: 'dom',
                    setupFiles: [
                        'tests/stubs/navigationSetup.ts',
                        'tests/stubs/selectionSetup.ts',
                    ],
                },
            },
            {
                extends: true,
                test: {
                    environment: 'node',
                    include: ['tests/integration/**/*.test.ts'],
                    name: 'integration',
                    testTimeout: BOOK_BUILD_TIMEOUT_MS,
                },
            },
        ],
        reporters: ['minimal'],
        server: { deps: { inline: ['next-intl'] } },
        slowTestThreshold: 300,
        testTimeout: 10_000,
    },
});

export default config;

function stub(name: string): string {
    return new URL(`tests/stubs/${name}.ts`, import.meta.url).pathname;
}
