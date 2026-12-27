import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    asNobody,
    captureError,
    FaultPlace,
    nameMember,
} from '~/server/captureError';

const reports = vi.hoisted(() => ({
    forNobody: vi.fn((work: () => unknown) => work()),
    nameVisitor: vi.fn(),
    reportCaught: vi.fn(),
}));

vi.mock('~/lib/observability/server-sentry', () => reports);

const error = new Error('the disk is full');

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

it('writes a caught error in the log and reports it with its place', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://a@errors.example.test/1');
    captureError(error, FaultPlace.Book, 'The book could not be built');
    await nameMember('mina');

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
        'The book could not be built: Error: the disk is full',
    );
    expect(reports.reportCaught).toHaveBeenCalledExactlyOnceWith(
        error,
        FaultPlace.Book,
    );
    expect(reports.nameVisitor).toHaveBeenCalledExactlyOnceWith('mina');
});

it.each([
    ['https://a@errors.example.test/1', 1],
    ['', 0],
])('does shared work with reports to %j', async (dsn, times) => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', dsn);

    expect(await asNobody(() => 'built')).toBe('built');
    await expect(asNobody(() => Promise.reject(error))).rejects.toBe(error);
    expect(reports.forNobody).toHaveBeenCalledTimes(2 * times);
});

it('keeps the password of an address out of the log', () => {
    captureError(
        new Error('No postgres://site:secret@database/book'),
        FaultPlace.Book,
        'The book could not be read',
    );

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
        'The book could not be read: Error: No postgres://database/book',
    );
});

it('only writes the log without an address to report to', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    captureError(error, FaultPlace.Book, 'The book could not be built');
    await nameMember('mina');

    expect(console.error).toHaveBeenCalledOnce();
    expect(reports.reportCaught).not.toHaveBeenCalled();
    expect(reports.nameVisitor).not.toHaveBeenCalled();
});
