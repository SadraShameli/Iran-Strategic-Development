import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { config } from 'zod';

const buildInBackground = vi.hoisted(() => vi.fn());

vi.mock('~/server/book/bookBuilds', () => ({ buildInBackground }));

const { jitless } = config();

beforeEach(() => {
    vi.resetModules();
    buildInBackground.mockReset();
    config({ jitless: false });
});

afterEach(() => {
    vi.unstubAllEnvs();
    config({ jitless });
});

async function startOn(runtime: string): Promise<void> {
    vi.stubEnv('NEXT_RUNTIME', runtime);
    const { register } = await import('~/instrumentation');
    await register();
}

it('builds the book when the site starts, after Zod stops generating code', async () => {
    const jitlessAtBuild: unknown[] = [];
    buildInBackground.mockImplementation(() => {
        jitlessAtBuild.push(config().jitless);
    });

    await startOn('nodejs');

    expect(jitlessAtBuild).toEqual([true]);
});

it('does nothing on another runtime', async () => {
    await startOn('edge');

    expect(buildInBackground).not.toHaveBeenCalled();
    expect(config().jitless).toBe(false);
});
