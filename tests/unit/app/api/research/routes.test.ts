import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSession } from '~tests/stubs/betterAuth';

import { GET as getDocument } from '~/app/api/research/document/route';
import { GET as getIndex } from '~/app/api/research/index/route';
import { researchLibrary } from '~/app/api/research/library';
import { GET as getSearch } from '~/app/api/research/search/route';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { MatchMode } from '~/lib/book/search/PersianPattern';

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
    isComplete: true,
    matchCount: 0,
};

const library = {
    document: vi.spyOn(researchLibrary, 'document'),
    index: vi.spyOn(researchLibrary, 'index'),
    isImported: vi.spyOn(researchLibrary, 'isImported'),
    search: vi.spyOn(researchLibrary, 'search'),
};

function document(query: string, init?: RequestInit): Promise<Response> {
    return getDocument(new Request(`${BASE}/document${query}`, init));
}

function index(init?: RequestInit): Promise<Response> {
    return getIndex(new Request(`${BASE}/index`, init));
}

function search(query: string, init?: RequestInit): Promise<Response> {
    return getSearch(new Request(`${BASE}/search${query}`, init));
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
    it('answer a member, and ask again before a kept answer is used', async () => {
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
        ).toEqual(Array.from({ length: 3 }, () => [200, 'private, no-cache']));
        const bodies: unknown[] = await Promise.all(
            responses.map((response) => response.json()),
        );
        expect(bodies).toEqual([INDEX, DOCUMENT, RESULT]);
    });

    it('send nothing twice, until the answer changes', async () => {
        const first = await index();
        const etag = first.headers.get('etag') ?? '';
        const again = () => index({ headers: { 'If-None-Match': etag } });

        const same = await again();
        expect([same.status, await same.text()]).toEqual([304, '']);
        expect(same.headers.get('etag')).toBe(etag);

        library.index.mockResolvedValue({
            kinds: [
                { documents: [], kind: DocumentKind.Country, label: 'Country' },
            ],
        });
        await expect(status(again())).resolves.toBe(200);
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
        for (const query of ['', '?id=']) {
            await expect(status(document(query))).resolves.toBe(400);
        }
        expect(library.document).not.toHaveBeenCalled();

        library.document.mockResolvedValue(null);
        for (const id of ['../secret', 'no/such', 'rc/p16-rc02.md']) {
            await expect(status(document(`?id=${id}`))).resolves.toBe(404);
        }
        const missing = await document('?id=countries/missing');
        expect(missing.status).toBe(404);
        expect(await missing.json()).toEqual({
            error: 'There is no research document countries/missing.',
        });
    });

    it('pass a search on, with its defaults', async () => {
        await search('?q=%20گلدان%20');
        await search(
            '?q=گلدان&mode=whole-word&limit=1&id=countries/finland&after=12',
        );

        expect(library.search.mock.calls.map(([request]) => request)).toEqual([
            { limit: 3, mode: MatchMode.Substring, query: 'گلدان' },
            {
                after: 12,
                id: 'countries/finland',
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
            '?q=x&limit=201',
            '?q=x&limit=many',
            '?q=x&id=book/one',
            '?q=x&after=-1',
        ]) {
            await expect(status(search(query))).resolves.toBe(400);
        }
        expect(library.search).not.toHaveBeenCalled();
    });

    it('give many lines only of one document', async () => {
        await search('?q=گلدان&limit=200');
        await search('?q=گلدان&limit=200&id=countries/finland');

        expect(
            library.search.mock.calls.map(([request]) => request.limit),
        ).toEqual([10, 200]);
    });

    it('answer 499 when the visitor left and 500 when the database fails', async () => {
        const log = vi.spyOn(console, 'error').mockReturnValue();
        const left = new DOMException('gone', 'ResponseAborted');
        const leaving = { signal: AbortSignal.abort(left) };
        library.document.mockRejectedValue(left);
        library.search.mockRejectedValue(left);
        library.index.mockRejectedValue(new Error('connection refused'));

        await expect(
            Promise.all(
                [
                    index(),
                    document('?id=countries/finland', leaving),
                    search('?q=گلدان', leaving),
                ].map(status),
            ),
        ).resolves.toEqual([500, 499, 499]);
        expect(log).toHaveBeenCalledExactlyOnceWith(
            'The research archive could not be read: Error: connection refused',
        );
        log.mockRestore();
    });
});
