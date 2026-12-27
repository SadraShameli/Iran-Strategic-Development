import { defineConfig, devices } from '@playwright/test';

import {
    BREAKING_SITE,
    CHANGING_SITE,
    READING_SITE,
    type Site,
} from './tests/e2e/isolation';
import type { SiteOptions } from './tests/e2e/support';

const BREAKING_SPEC = 'reports.spec.ts';
const CHANGING_SPECS = ['changedBook.spec.ts', 'saving.spec.ts'];

const config = defineConfig<object, SiteOptions>({
    expect: { timeout: 15_000 },
    forbidOnly: true,
    fullyParallel: true,
    globalSetup: './tests/e2e/global-setup.ts',
    outputDir: '.cache/playwright',
    projects: [
        {
            name: 'chromium',
            testIgnore: [BREAKING_SPEC, ...CHANGING_SPECS],
            use: devices['Desktop Chrome'],
        },
        {
            name: 'webkit',
            testMatch: 'tooltips.spec.ts',
            use: devices['Desktop Safari'],
        },
        {
            fullyParallel: false,
            name: 'changing',
            testMatch: CHANGING_SPECS,
            use: { ...devices['Desktop Chrome'], ...optionsOf(CHANGING_SITE) },
            workers: 1,
        },
        {
            fullyParallel: false,
            name: 'breaking',
            testMatch: BREAKING_SPEC,
            use: { ...devices['Desktop Chrome'], ...optionsOf(BREAKING_SITE) },
            workers: 1,
        },
    ],
    reporter: 'list',
    retries: 0,
    testDir: './tests/e2e',
    timeout: 60_000,
    use: {
        ...optionsOf(READING_SITE),
        screenshot: 'only-on-failure',
        timezoneId: 'Europe/Amsterdam',
        trace: 'retain-on-failure',
    },
});

export default config;

function optionsOf(site: Site) {
    return { baseURL: site.address, site, storageState: site.state };
}
