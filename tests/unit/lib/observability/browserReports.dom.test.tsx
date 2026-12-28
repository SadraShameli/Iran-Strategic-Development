import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
    browserTracingIntegration: vi.fn(),
    captureException: vi.fn(),
    captureRouterTransitionStart: vi.fn(),
    createUrlRouteProvider: vi.fn(),
    getClient: vi.fn(),
    init: vi.fn(),
    setUser: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => sdk);

const DSN = 'https://invented@errors.example.test/1';
const uncaught = {
    mechanism: {
        handled: false,
        type: 'auto.browser.global_handlers.onerror',
    },
};
const page = { readyState: 'loading' };

const reports = () => import('~/lib/observability/browser-reports');

function breaks(error: unknown): void {
    window.dispatchEvent(new ErrorEvent('error', { error }));
}

beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    page.readyState = 'loading';
    vi.spyOn(document, 'readyState', 'get').mockImplementation(
        () => page.readyState as DocumentReadyState,
    );
});

afterEach(() => {
    window.dispatchEvent(new Event('load'));
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

it('leaves Sentry out of the way until the page has loaded', async () => {
    const { startBrowserReports } = await reports();
    const started = startBrowserReports();
    await vi.dynamicImportSettled();
    expect(sdk.init).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('load'));
    await started;
    expect(sdk.init).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
            dsn: DSN,
            transportOptions: {
                fetchOptions: { referrerPolicy: 'same-origin' },
            },
            tunnel: { path: '/monitoring' },
        }),
    );
    expect(sdk.captureException).not.toHaveBeenCalled();
});

it('reports an error from before the page has loaded, once', async () => {
    const { startBrowserReports } = await reports();
    const started = startBrowserReports();
    const error = new Error('too early');
    breaks(error);
    await vi.waitFor(() => {
        expect(sdk.captureException).toHaveBeenCalled();
    });
    window.dispatchEvent(new Event('load'));
    await started;
    breaks(error);

    expect(sdk.captureException).toHaveBeenCalledExactlyOnceWith(
        error,
        uncaught,
    );
});

it('sends what it kept once Sentry can load after all', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    sdk.init.mockImplementationOnce(() => {
        throw new Error('the file is gone');
    });
    const { startBrowserReports } = await reports();
    void startBrowserReports();
    const [first, second] = [new Error('first'), new Error('second')];
    breaks(first);
    await vi.waitFor(() => {
        expect(console.warn).toHaveBeenCalled();
    });
    expect(sdk.captureException).not.toHaveBeenCalled();

    vi.resetModules();
    breaks(second);
    await vi.waitFor(() => {
        expect(sdk.captureException.mock.calls).toEqual([
            [first, uncaught],
            [second, uncaught],
        ]);
    });
});

it('says for whom the page was made, before and after Sentry has loaded', async () => {
    const { nameVisitor, startBrowserReports } = await reports();
    nameVisitor('mina');
    const started = startBrowserReports();
    window.dispatchEvent(new Event('load'));
    await started;
    nameVisitor(null);

    expect(sdk.setUser.mock.calls).toEqual([[{ id: 'mina' }], [null]]);
});

it('hands over its client once, with the address the visitor is going to', async () => {
    const client = {};
    sdk.getClient.mockReturnValue(client);
    const onReady = vi.fn();
    const { reportRouterTransition, startBrowserReports } = await reports();
    const started = startBrowserReports(onReady);
    const moving = reportRouterTransition('/private', 'push');
    expect(onReady).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('load'));
    await Promise.all([started, moving]);
    expect(onReady).toHaveBeenCalledExactlyOnceWith(client, '/private');
});

it('loads nothing without an address to report to', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    const { reportRouterTransition, startBrowserReports } = await reports();
    await startBrowserReports();
    breaks(new Error('nobody hears this'));
    await reportRouterTransition('/book', 'push');

    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.captureException).not.toHaveBeenCalled();
});
