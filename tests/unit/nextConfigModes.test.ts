import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
});

async function configIn(mode: 'development' | 'production') {
    vi.stubEnv('SKIP_ENV_VALIDATION', '1');
    vi.stubEnv('NODE_ENV', mode);
    vi.resetModules();
    const { default: config } = await import('../../next.config.js');
    return config;
}

describe('next.config', () => {
    it.each(['development', 'production'] as const)(
        'uses the Rust compiler of React only with the compiler itself in %s',
        async (mode) => {
            const { experimental, reactCompiler } = await configIn(mode);

            expect(experimental?.turbopackRustReactCompiler).toBe(true);
            expect(reactCompiler).toBe(true);
        },
    );

    it('repeats the messages of the browser only while developing', async () => {
        const [developing, hosted] = [
            await configIn('development'),
            await configIn('production'),
        ];

        expect(developing.logging).toEqual({ browserToTerminal: true });
        expect(hosted.logging).toBeUndefined();
    });
});
