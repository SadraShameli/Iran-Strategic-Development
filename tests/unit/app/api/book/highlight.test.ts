import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type * as HighlightModule from '~/server/book/HighlightService';

import { GET } from '~/app/api/book/highlight/route';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { TooManyMatchesError } from '~/server/book/HighlightService';

const service = vi.hoisted(() => ({
    highlight: vi.fn(),
    open: vi.fn(),
}));

vi.hoisted(() => {
    vi.resetModules();
});

vi.mock('~/server/book/HighlightService', async (importOriginal) => {
    const original = await importOriginal<typeof HighlightModule>();
    return { ...original, HighlightService: { open: service.open } };
});

const VERSION = 'a'.repeat(64);
const HIGHLIGHTED = 'c'.repeat(40);

function request(params: Record<string, string>): Request {
    return new Request(
        `http://localhost/api/book/highlight?${new URLSearchParams(params).toString()}`,
    );
}

afterAll(() => {
    vi.doUnmock('~/server/book/HighlightService');
    vi.resetModules();
});

describe('GET /api/book/highlight', () => {
    const previousRoot = process.env.BOOK_ROOT;

    beforeEach(() => {
        vi.stubEnv('NODE_ENV', 'development');
        process.env.BOOK_ROOT = '/tmp/highlight-route-test';
        service.open.mockResolvedValue({ highlight: service.highlight });
        service.highlight.mockReset();
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        if (previousRoot === undefined) delete process.env.BOOK_ROOT;
        else process.env.BOOK_ROOT = previousRoot;
    });

    it('returns the highlighted PDF and the exact hit positions', async () => {
        service.highlight.mockResolvedValue({
            hits: [{ page: 12, y: 300.5 }],
            pdf: HIGHLIGHTED,
        });

        const response = await GET(
            request({
                mode: MatchMode.WholeWord,
                q: '  آموزش ',
                version: VERSION,
            }),
        );

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({
            hits: [{ page: 12, y: 300.5 }],
            pdf: HIGHLIGHTED,
        });
        expect(service.highlight).toHaveBeenCalledWith(
            { mode: MatchMode.WholeWord, query: 'آموزش', version: VERSION },
            expect.any(AbortSignal),
        );
    });

    it('defaults to substring matching', async () => {
        service.highlight.mockResolvedValue({ hits: [], pdf: VERSION });

        await GET(request({ q: 'ایران', version: VERSION }));

        expect(service.highlight).toHaveBeenCalledWith(
            { mode: MatchMode.Substring, query: 'ایران', version: VERSION },
            expect.any(AbortSignal),
        );
    });

    it('keeps one highlight service for the whole process', async () => {
        service.highlight.mockResolvedValue({ hits: [], pdf: VERSION });
        service.open.mockClear();

        await GET(request({ q: 'ایران', version: VERSION }));
        await GET(request({ q: 'آموزش', version: VERSION }));

        expect(service.open.mock.calls.length).toBeLessThanOrEqual(1);
    });

    it.each([
        ['a missing query', { version: VERSION }],
        ['a blank query', { q: ' '.repeat(3), version: VERSION }],
        ['an unknown mode', { mode: 'fuzzy', q: 'ایران', version: VERSION }],
        [
            'a highlight id instead of a version',
            { q: 'ایران', version: HIGHLIGHTED },
        ],
        [
            'a path instead of a version',
            { q: 'ایران', version: '../dist/book' },
        ],
        ['an overlong query', { q: 'ا'.repeat(201), version: VERSION }],
    ])('rejects %s', async (_, params) => {
        const response = await GET(request(params));

        expect(response.status).toBe(400);
        expect(service.highlight).not.toHaveBeenCalled();
    });

    it('answers 409 when the book changed since that version', async () => {
        service.highlight.mockResolvedValue(null);

        const response = await GET(request({ q: 'ایران', version: VERSION }));

        expect(response.status).toBe(409);
    });

    it('answers 422 when the search has too many matches', async () => {
        service.highlight.mockRejectedValue(new TooManyMatchesError());

        const response = await GET(request({ q: 'و', version: VERSION }));

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({
            error: 'The search has more than 5000 matches; search for something more precise.',
        });
    });

    it('answers 500 when Typst cannot highlight the book, and tells the reason only in the log', async () => {
        const log = vi.spyOn(console, 'error').mockReturnValue();
        service.highlight.mockRejectedValue(new Error('typst exited with 1'));

        const response = await GET(request({ q: 'ایران', version: VERSION }));

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            error: 'The book could not be highlighted.',
        });
        expect(log).toHaveBeenCalledExactlyOnceWith(
            'The book could not be highlighted: Error: typst exited with 1',
        );
        log.mockRestore();
    });

    it('stops the work when the visitor leaves', async () => {
        const leaving = new AbortController();
        service.highlight.mockImplementation(
            (_, signal: AbortSignal) =>
                new Promise((_resolve, reject) => {
                    signal.addEventListener('abort', () => {
                        reject(new DOMException('gone', 'ResponseAborted'));
                    });
                }),
        );
        const url = request({ q: 'ایران', version: VERSION }).url;
        const answer = GET(new Request(url, { signal: leaving.signal }));
        await vi.waitFor(() => {
            expect(service.highlight).toHaveBeenCalledOnce();
        });

        leaving.abort();

        const response = await answer;
        expect(response.status).toBe(499);
    });
});
