import { defineConfig, devices } from '@playwright/test';

const CI = process.env['CI'] !== undefined;

export default defineConfig({
    testDir: '.',
    testMatch: '*.deployed.ts',
    forbidOnly: CI,
    // The site is across the network, where one slow image should not fail a release that worked.
    retries: CI ? 2 : 0,
    reporter: [['list'], ['html', { open: 'never' }]],
    use: {
        baseURL: process.env['SITE_ORIGIN'],
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
