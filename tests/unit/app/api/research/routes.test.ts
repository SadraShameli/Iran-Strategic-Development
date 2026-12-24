import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as getDocument } from '~/app/api/research/document/route';
import { GET as getIndex } from '~/app/api/research/index/route';
import { researchLibrary } from '~/app/api/research/library';
import { GET as getSearch } from '~/app/api/research/search/route';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { MatchMode } from '~/lib/book/search/PersianPattern';

import { getSession } from '../../../../stubs/betterAuth';

const BASE = 'https://book.example.org/api/research';
const DOCUMENT = {
    body: '# گلدان\n',
    bodyStartLine: 9,
    id: 'countries/finland',
    kind: DocumentKind.Country,
    source: 'فنلاند.docx',
    title: 'فنلاند',
};
const INDEX = { kinds: [] };
const RESULT = {
    documents: [],
    elapsedMs: 1,
    isComplete: true,
    matchCount: 0,
};

const library = {
    document: vi.spyOn(researchLibrary, 'document'),
    index: vi.spyOn(researchLibrary, 'index'),
    isImported: vi.spyOn(researchLibrary, 'isImported'),
    search: vi.spyOn(researchLibrary, 'search'),
};

function document(query: string): Promise<Response> {
    return getDocument(new Request(`${BASE}/document${query}`));
}

function index(): Promise<Response> {
    return getIndex(new Request(`${BASE}/index`));
}

function search(query: string): Promise<Response> {
    return getSearch(new Request(`${BASE}/search${query}`));
}

async function status(answer: Promise<Response>): Promise<number> {
    const response = await answer;
    return response.status;
}

beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    library.document.mockReset().mockResolvedValue(DOCUMENT);
    library.index.mockReset().mockResolvedValue(INDEX);
    library.isImported.mockReset().mockResolvedValue(true);
    library.search.mockReset().mockResolvedValue(RESULT);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('research API routes', () => {
    it('answer a member, uncached', async () => {
        const responses = await Promise.all([
            index(),
            document('?id=countries/finland'),
            search('?q=گلدان'),
        ]);

        expect(
            responses.map(({ headers, status: code }) => [
                code,
                headers.get('cache-control'),
            ]),
        ).toEqual(Array.from({ length: 3 }, () => [200, 'no-store']));
        const bodies: unknown[] = await Promise.all(
            responses.map((response) => response.json()),
        );
        expect(bodies).toEqual([INDEX, DOCUMENT, RESULT]);
    });

    it('answer 404 until the archive is imported', async () => {
        library.document.mockResolvedValue(null);
        library.index.mockResolvedValue(null);
        library.isImported.mockResolvedValue(false);
        library.search.mockResolvedValue(null);

        const responses = await Promise.all([
            index(),
            document('?id=countries/finland'),
            search('?q=گلدان'),
        ]);

        for (const response of responses) {
            expect(response.status).toBe(404);
            expect(await response.json()).toEqual({
                error: 'The research archive is not imported yet.',
            });
        }
    });

    it('never read the archive for a visitor who is not signed in', async () => {
        getSession
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(null);

        await expect(
            Promise.all(
                [
                    index(),
                    document('?id=countries/finland'),
                    search('?q=گلدان'),
                ].map(status),
            ),
        ).resolves.toEqual([401, 401, 401]);
        expect(library.index).not.toHaveBeenCalled();
        expect(library.document).not.toHaveBeenCalled();
        expect(library.search).not.toHaveBeenCalled();
    });

    it('check the id of a document', async () => {
        for (const query of [
            '',
            '?id=',
            '?id=../secret',
            '?id=book/one',
            '?id=rc/p16-rc02.md',
        ]) {
            await expect(status(document(query))).resolves.toBe(400);
        }
        expect(library.document).not.toHaveBeenCalled();

        library.document.mockResolvedValue(null);
        const missing = await document('?id=countries/missing');
        expect(missing.status).toBe(404);
        expect(await missing.json()).toEqual({
            error: 'There is no research document countries/missing.',
        });
    });

    it('pass a search on, with its defaults', async () => {
        await search('?q=%20گلدان%20');
        await search('?q=گلدان&mode=whole-word&limit=1&kind=country');

        expect(library.search.mock.calls.map(([request]) => request)).toEqual([
            { limit: 200, mode: MatchMode.Substring, query: 'گلدان' },
            {
                kind: DocumentKind.Country,
                limit: 1,
                mode: MatchMode.WholeWord,
                query: 'گلدان',
            },
        ]);
    });

    it('check a search', async () => {
        for (const query of [
            '',
            '?q=',
            '?q=%20',
            `?q=${'آ'.repeat(201)}`,
            '?q=x&mode=fuzzy',
            '?q=x&limit=0',
            '?q=x&limit=1001',
            '?q=x&limit=many',
            '?q=x&kind=book',
        ]) {
            await expect(status(search(query))).resolves.toBe(400);
        }
        expect(library.search).not.toHaveBeenCalled();
    });

    it('answer 499 when the visitor left and 500 when the database fails', async () => {
        const log = vi.spyOn(console, 'error').mockReturnValue();
        const left = new DOMException('gone', 'AbortError');
        library.document.mockRejectedValue(left);
        library.search.mockRejectedValue(left);
        library.index.mockRejectedValue(new Error('connection refused'));

        await expect(
            Promise.all(
                [
                    index(),
                    document('?id=countries/finland'),
                    search('?q=گلدان'),
                ].map(status),
            ),
        ).resolves.toEqual([500, 499, 499]);
        expect(log).toHaveBeenCalledExactlyOnceWith(
            'The research archive could not be read: Error: connection refused',
        );
        log.mockRestore();
    });
});
