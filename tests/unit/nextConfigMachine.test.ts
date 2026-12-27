import type * as OperatingSystem from 'node:os';

import { afterEach, describe, expect, it, vi } from 'vitest';

const GIGABYTE = 1024 ** 3;

const machine = vi.hoisted(() => ({ cores: 1, memory: 0 }));

vi.mock('node:os', async (importOriginal) => ({
    ...(await importOriginal<typeof OperatingSystem>()),
    availableParallelism: () => machine.cores,
    totalmem: () => machine.memory,
}));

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

describe('next.config on this machine', () => {
    it.each([
        ['memory', 32, 16, 4],
        ['cores', 2, 64, 2],
        ['at least one worker', 8, 2, 1],
    ])('is limited by %s', async (_, cores, gigabytes, workers) => {
        Object.assign(machine, { cores, memory: gigabytes * GIGABYTE });

        const { experimental } = await configIn('production');

        expect(experimental?.cpus).toBe(workers);
    });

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
