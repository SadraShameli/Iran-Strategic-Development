import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
});

async function configWith(standalone: string | undefined) {
    vi.stubEnv('SKIP_ENV_VALIDATION', '1');
    vi.stubEnv('NEXT_STANDALONE', standalone);
    vi.resetModules();
    const { default: config } = await import('../../next.config.js');
    return config;
}

describe('next.config for the compiled site', () => {
    it('never writes pages into the read-only files of the program', async () => {
        const { experimental, output } = await configWith('1');

        expect(output).toBe('standalone');
        expect(experimental?.isrFlushToDisk).toBe(false);
    });

    it('leaves a normal build as it is', async () => {
        const { experimental, output } = await configWith(undefined);

        expect(output).toBeUndefined();
        expect(experimental?.isrFlushToDisk).toBeUndefined();
    });
});
