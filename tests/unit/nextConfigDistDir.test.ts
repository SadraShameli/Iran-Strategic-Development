import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
});

async function distDir(value: string | undefined): Promise<unknown> {
    vi.stubEnv('SKIP_ENV_VALIDATION', '1');
    vi.stubEnv('NEXT_DIST_DIR', value);
    vi.resetModules();
    const { default: config } = await import('../../next.config.js');
    return config.distDir;
}

describe('next.config distDir', () => {
    it('builds into .next by default', async () => {
        expect(await distDir(undefined)).toBe('.next');
    });

    it('lets the end-to-end server use its own directory beside the dev server', async () => {
        expect(await distDir('.next-e2e')).toBe('.next-e2e');
    });
});
