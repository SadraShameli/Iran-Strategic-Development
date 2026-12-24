import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type * as ExporterModule from '~/server/book/Exporter';

import { POST as build } from '~/app/api/book/build/route';
import { GET as exportPdf } from '~/app/api/book/export/route';

const services = vi.hoisted(() => ({
    exportPdf: vi.fn(),
    request: vi.fn(),
}));

vi.hoisted(() => {
    vi.resetModules();
});

vi.mock('~/server/book/bookBuilds', () => ({
    buildInBackground: vi.fn(),
    requestBuild: services.request,
}));

vi.mock('~/server/book/Exporter', async (importOriginal) => {
    const original = await importOriginal<typeof ExporterModule>();
    return {
        ...original,
        Exporter: {
            open: () => Promise.resolve({ export: services.exportPdf }),
        },
    };
});

const JSON_TYPE = { 'content-type': 'application/json' };

const root = await mkdtemp(path.join(tmpdir(), 'build-export-routes-'));
const previousRoot = process.env.BOOK_ROOT;

function buildRequest(headers: Record<string, string> = JSON_TYPE): Request {
    return new Request('http://localhost/api/book/build', {
        headers,
        method: 'POST',
    });
}

function exportRequest(params: Record<string, string>): Request {
    return new Request(
        `http://localhost/api/book/export?${new URLSearchParams(params).toString()}`,
    );
}

beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development');
    process.env.BOOK_ROOT = root;
    services.exportPdf.mockReset();
    services.request.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
    if (previousRoot === undefined) delete process.env.BOOK_ROOT;
    else process.env.BOOK_ROOT = previousRoot;
});

afterAll(async () => {
    vi.doUnmock('~/server/book/bookBuilds');
    vi.doUnmock('~/server/book/Exporter');
    vi.resetModules();
    await rm(root, { force: true, recursive: true });
});

describe('POST /api/book/build', () => {
    it('answers with the build it asked for, also when that build failed', async () => {
        const built = {
            diagnostics: [],
            durationMs: 400,
            finishedAt: '2026-10-10T08:00:00.000Z',
            state: 'succeeded',
        };
        const failed = { ...built, state: 'failed' };
        services.request.mockResolvedValueOnce(built);
        services.request.mockResolvedValueOnce(failed);

        const first = await build(buildRequest());
        const second = await build(buildRequest());

        expect([first.status, second.status]).toEqual([200, 200]);
        expect(await first.json()).toEqual({ build: built });
        expect(await second.json()).toEqual({ build: failed });
    });

    it('answers 500 when no build could run, and tells the reason only in the log', async () => {
        const log = vi.spyOn(console, 'error').mockReturnValue();
        services.request.mockRejectedValueOnce(new Error('no database'));

        const response = await build(buildRequest());

        expect(response.status).toBe(500);
        expect(await response.text()).not.toContain('no database');
        expect(log).toHaveBeenCalledExactlyOnceWith(
            'A request for the book failed: Error: no database',
        );
        log.mockRestore();
    });

    it('refuses what is not JSON and what another site sends, without building', async () => {
        const refused: Record<string, string>[] = [
            {},
            { 'content-type': 'text/plain' },
            {
                'content-type': 'application/json',
                'sec-fetch-site': 'cross-site',
            },
            {
                'content-type': 'application/json',
                host: 'localhost:3000',
                origin: 'https://evil.example',
            },
        ];

        const responses = await Promise.all(
            refused.map((headers) => build(buildRequest(headers))),
        );

        expect(responses.map((response) => response.status)).toEqual([
            415, 415, 403, 403,
        ]);
        expect(services.request).not.toHaveBeenCalled();
    });

    it('builds for the dashboard on this computer', async () => {
        services.request.mockResolvedValueOnce({ state: 'succeeded' });

        const response = await build(
            buildRequest({
                'content-type': 'application/json',
                host: 'localhost:3000',
                origin: 'http://localhost:3000',
                'sec-fetch-site': 'same-origin',
            }),
        );

        expect(response.status).toBe(200);
        expect(services.request).toHaveBeenCalledOnce();
    });
});

describe('GET /api/book/export', () => {
    it('sends the PDF of a chapter as a download', async () => {
        const file = path.join(root, 'book-ch00.pdf');
        await writeFile(file, '%PDF-1.7 export');
        services.exportPdf.mockResolvedValue({
            file,
            name: 'book-ch00.pdf',
            pages: { end: 6, start: 3 },
            status: 'ready',
        });

        const response = await exportPdf(exportRequest({ chapter: '۰' }));

        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe('application/pdf');
        expect(response.headers.get('content-disposition')).toBe(
            'attachment; filename="book-ch00.pdf"',
        );
        expect(await response.text()).toBe('%PDF-1.7 export');
        expect(services.exportPdf).toHaveBeenCalledWith({ chapter: 0 });
    });

    it('accepts a version so each build gets its own address', async () => {
        const file = path.join(root, 'book-p40-44.pdf');
        await writeFile(file, '%PDF-1.7 excerpt');
        services.exportPdf.mockResolvedValue({
            file,
            name: 'book-p40-44.pdf',
            pages: { end: 44, start: 40 },
            status: 'ready',
        });

        const response = await exportPdf(
            exportRequest({ pages: '40-44', version: 'abc123' }),
        );

        expect(response.status).toBe(200);
        expect(services.exportPdf).toHaveBeenCalledWith({
            pages: { end: 44, start: 40 },
        });
    });

    it('reads notes and page ranges, and answers 400, 404 and 409', async () => {
        services.exportPdf.mockResolvedValueOnce({ status: 'stale' });
        services.exportPdf.mockResolvedValueOnce({
            message: 'There is no chapter 120; the book has chapters 0–39.',
            status: 'unknown',
        });

        const stale = await exportPdf(exportRequest({ note: '1' }));
        const unknown = await exportPdf(exportRequest({ pages: '37-58' }));
        const both = await exportPdf(
            exportRequest({ chapter: '1', note: '1' }),
        );
        const neither = await exportPdf(exportRequest({}));

        expect(services.exportPdf.mock.calls).toEqual([
            [{ note: 1 }],
            [{ pages: { end: 58, start: 37 } }],
        ]);
        expect([
            stale.status,
            unknown.status,
            both.status,
            neither.status,
        ]).toEqual([409, 404, 400, 400]);
        expect(await unknown.json()).toEqual({
            error: 'There is no chapter 120; the book has chapters 0–39.',
        });
    });
});
