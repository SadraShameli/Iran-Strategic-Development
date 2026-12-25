import { defineConfig, devices } from '@playwright/test';

import { E2E_ADDRESS } from './tests/e2e/isolation';

const config = defineConfig({
    expect: { timeout: 15_000 },
    forbidOnly: !!process.env.CI,
    fullyParallel: false,
    globalSetup: './tests/e2e/global-setup.ts',
    outputDir: '.cache/playwright',
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        {
            name: 'webkit',
            testMatch: 'tooltips.spec.ts',
            use: { ...devices['Desktop Safari'] },
        },
    ],
    reporter: process.env.CI ? 'github' : 'list',
    retries: process.env.CI ? 2 : 0,
    testDir: './tests/e2e',
    timeout: 60_000,
    use: { baseURL: E2E_ADDRESS, trace: 'on-first-retry' },
    workers: 1,
});

export default config;
