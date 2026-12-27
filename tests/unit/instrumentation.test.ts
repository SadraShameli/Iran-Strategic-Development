import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const buildInBackground = vi.hoisted(() => vi.fn());

vi.mock('~/server/book/bookBuilds', () => ({ buildInBackground }));

beforeEach(() => {
    vi.resetModules();
    buildInBackground.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
});

async function startOn(runtime: string): Promise<void> {
    vi.stubEnv('NEXT_RUNTIME', runtime);
    const { register } = await import('~/instrumentation');
    await register();
}

it('builds the book when the site starts', async () => {
    await startOn('nodejs');

    expect(buildInBackground).toHaveBeenCalledOnce();
});

it('does nothing on another runtime', async () => {
    await startOn('edge');

    expect(buildInBackground).not.toHaveBeenCalled();
});
