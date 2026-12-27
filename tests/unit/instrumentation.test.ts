import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { buildInBackground, startMail } = vi.hoisted(() => ({
    buildInBackground: vi.fn(),
    startMail: vi.fn(),
}));
const reports = vi.hoisted(() => ({
    reportRequestError: vi.fn(),
    startServerReports: vi.fn(),
}));

const DSN = 'https://invented@errors.example.test/1';

vi.mock('~/lib/observability/server-sentry', () => reports);
vi.mock('~/server/book/bookBuilds', () => ({ buildInBackground }));
vi.mock('~/server/email/mail', () => ({ startMail }));

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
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

async function breakOn(runtime: string): Promise<void> {
    vi.stubEnv('NEXT_RUNTIME', runtime);
    const { onRequestError } = await import('~/instrumentation');
    await onRequestError(
        new Error('gone'),
        { headers: {}, method: 'GET', path: '/book' },
        {
            renderSource: 'react-server-components',
            revalidateReason: undefined,
            routePath: '/[locale]/book',
            routerKind: 'App Router',
            routeType: 'render',
        },
    );
}

it('starts the reports first and passes on what breaks', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    await startOn('nodejs');
    await breakOn('nodejs');

    expect(reports.startServerReports).toHaveBeenCalledExactlyOnceWith(DSN);
    expect(reports.startServerReports).toHaveBeenCalledBefore(
        buildInBackground,
    );
    expect(reports.reportRequestError).toHaveBeenCalledOnce();
});

it.each([
    ['nodejs', ''],
    ['edge', DSN],
])('reports nothing on %s with the address %j', async (runtime, dsn) => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', dsn);
    await startOn(runtime);
    await breakOn(runtime);

    expect(reports.startServerReports).not.toHaveBeenCalled();
    expect(reports.reportRequestError).not.toHaveBeenCalled();
});
