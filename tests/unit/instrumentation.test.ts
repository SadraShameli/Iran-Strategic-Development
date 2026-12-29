import { readFile } from 'node:fs/promises';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';

const { buildInBackground, startMail } = vi.hoisted(() => ({
    buildInBackground: vi.fn(),
    startMail: vi.fn(),
}));
const endWithoutWaiting = vi.hoisted(() => vi.fn<(ms: number) => void>());
const reports = vi.hoisted(() => ({
    reportRequestError: vi.fn(),
    startServerReports: vi.fn(),
}));

const DSN = 'https://invented@errors.example.test/1';

vi.mock('~/lib/observability/server-sentry', () => reports);
vi.mock('~/server/book/bookBuilds', () => ({ buildInBackground }));
vi.mock('~/server/email/mail', () => ({ startMail }));
vi.mock('~/server/stopping', () => ({ endWithoutWaiting }));

const composeSchema = z.object({
    services: z.object({
        web: z.object({ stop_grace_period: z.string().regex(/^\d+s$/u) }),
    }),
});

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

it('ends by itself before Docker ends it by force', async () => {
    await startOn('nodejs');

    const compose = await readFile(
        'docker/docker-compose.production.yml',
        'utf8',
    );
    const { services } = composeSchema.parse(parse(compose, { merge: true }));
    const [endsWithinMs = 0] = endWithoutWaiting.mock.calls[0] ?? [];
    expect(endsWithinMs).toBeGreaterThan(0);
    expect(endsWithinMs).toBeLessThan(
        Number.parseInt(services.web.stop_grace_period) * 1000,
    );
});

it('ends the site at once when a setting is wrong', async () => {
    const exit = vi.spyOn(process, 'exit').mockReturnValue(undefined as never);
    vi.stubEnv('TURNSTILE_SITE_KEY', 'alone');
    vi.spyOn(console, 'error').mockReturnValue();

    await startOn('nodejs');

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    exit.mockRestore();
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

    expect(reports.startServerReports).toHaveBeenCalledExactlyOnceWith(
        DSN,
        expect.any(Function),
    );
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
