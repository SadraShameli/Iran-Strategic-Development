import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { buildInBackground, startMail } = vi.hoisted(() => ({
    buildInBackground: vi.fn(),
    startMail: vi.fn(),
}));

vi.mock('~/server/book/bookBuilds', () => ({ buildInBackground }));
vi.mock('~/server/email/mail', () => ({ startMail }));

beforeEach(() => {
    vi.resetModules();
    buildInBackground.mockReset();
    startMail.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
});

async function startOn(runtime: string): Promise<void> {
    vi.stubEnv('NEXT_RUNTIME', runtime);
    const { register } = await import('~/instrumentation');
    await register();
}

it('builds the book and sends what waits when the site starts', async () => {
    await startOn('nodejs');

    expect(buildInBackground).toHaveBeenCalledOnce();
    expect(startMail).toHaveBeenCalledOnce();
});

it('does nothing on another runtime', async () => {
    await startOn('edge');

    expect(buildInBackground).not.toHaveBeenCalled();
    expect(startMail).not.toHaveBeenCalled();
});
