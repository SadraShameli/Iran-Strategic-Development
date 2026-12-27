import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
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
import { sampleSnapshot, VERSION_A } from '~tests/unit/components/fixtures';

import { GET as getPdf } from '~/app/api/book/pdf/[version]/route';
import {
    GET as getSnapshot,
    HEAD as headSnapshot,
} from '~/app/api/book/snapshot/route';
import { BUILDING_HEADER, ORDER_HEADER } from '~/lib/book/snapshot';
import { BookBuilder } from '~/server/book/BookBuilder';
import { ContentStore } from '~/server/book/ContentStore';

const SNAPSHOT_URL = 'http://localhost/api/book/snapshot';
const PDF_BYTES = '%PDF-1.7 fake book';

function pdfRequest(version: string, headers: Record<string, string> = {}) {
    return getPdf(
        request(`http://localhost/api/book/pdf/${version}`, headers),
        {
            params: Promise.resolve({ version }),
        },
    );
}

function request(url: string, headers: Record<string, string> = {}): Request {
    return new Request(url, { headers });
}

describe('book API routes', () => {
    let root: string;
    const hasTried = vi.spyOn(BookBuilder.prototype, 'hasTriedCurrentText');
    const storedOrder = vi.spyOn(ContentStore.prototype, 'shaOf');

    beforeEach(async () => {
        root = await mkdtemp(path.join(tmpdir(), 'book-routes-'));
        vi.stubEnv('NODE_ENV', 'development');
        vi.stubEnv('BOOK_OUTPUT_DIRECTORY', root);
        vi.stubGlobal('bookFreshnessCheckedAt', undefined);
        hasTried.mockReset().mockResolvedValue(true);
        storedOrder.mockReset().mockResolvedValue(VERSION_A);
    });

    afterEach(async () => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
        await rm(root, { force: true, recursive: true });
    });

    afterAll(() => {
        hasTried.mockRestore();
        storedOrder.mockRestore();
    });

    async function writeSnapshot(body: unknown): Promise<void> {
        await mkdir(root, { recursive: true });
        await writeFile(
            path.join(root, 'book.snapshot.json'),
            JSON.stringify(body),
        );
    }

    async function writePdf(version: string): Promise<void> {
        await mkdir(path.join(root, 'versions'), { recursive: true });
        await writeFile(
            path.join(root, 'versions', `${version}.pdf`),
            PDF_BYTES,
        );
    }

    describe('GET /api/book/snapshot', () => {
        it('answers 404 before the first build', async () => {
            const response = await getSnapshot(request(SNAPSHOT_URL));

            expect(response.status).toBe(404);
            expect(response.headers.get('cache-control')).toBe('no-store');
        });

        it('serves the snapshot with an ETag, for the browser to keep and ask about', async () => {
            await writeSnapshot(sampleSnapshot());

            const response = await getSnapshot(request(SNAPSHOT_URL));

            expect(response.status).toBe(200);
            expect(response.headers.get('content-type')).toContain(
                'application/json',
            );
            expect(response.headers.get('cache-control')).toBe(
                'private, no-cache',
            );
            expect(response.headers.get('etag')).toMatch(/^"[\da-f]+"$/u);
            expect(await response.json()).toEqual(sampleSnapshot());
        });

        it('answers 304 without a body when the ETag still matches', async () => {
            await writeSnapshot(sampleSnapshot());
            const first = await getSnapshot(request(SNAPSHOT_URL));
            const etag = first.headers.get('etag') ?? '';

            const exact = await getSnapshot(
                request(SNAPSHOT_URL, { 'if-none-match': etag }),
            );
            const weak = await getSnapshot(
                request(SNAPSHOT_URL, {
                    'if-none-match': `"other", W/${etag}`,
                }),
            );

            expect(exact.status).toBe(304);
            expect(await exact.text()).toBe('');
            expect(exact.headers.get('etag')).toBe(etag);
            expect(exact.headers.get('cache-control')).toBe(
                'private, no-cache',
            );
            expect(weak.status).toBe(304);
        });

        it('changes the ETag when a failed build rewrites only the build block', async () => {
            await writeSnapshot(sampleSnapshot());
            const first = await getSnapshot(request(SNAPSHOT_URL));
            const before = first.headers.get('etag');
            await writeSnapshot({
                ...sampleSnapshot(),
                build: { ...sampleSnapshot().build, durationMs: 1 },
            });

            const after = await getSnapshot(
                request(SNAPSHOT_URL, { 'if-none-match': before ?? '' }),
            );

            expect(after.status).toBe(200);
            expect(after.headers.get('etag')).not.toBe(before);
        });
    });

    describe('the snapshot of an older version of the site', () => {
        it.each([getSnapshot, headSnapshot])(
            'is a fault of the server, so that a page keeps the book it shows',
            async (ask) => {
                await writeSnapshot({ ...sampleSnapshot(), schemaVersion: 1 });

                const response = await ask(request(SNAPSHOT_URL));

                expect(response.status).toBe(503);
                expect(response.headers.get('etag')).toBeNull();
                expect(response.headers.get('cache-control')).toBe('no-store');
            },
        );

        it.each(['', '{', '[]', '{"schemaVersion":2}'])(
            'and a broken file "%s" never reach the page',
            async (text) => {
                await writeFile(path.join(root, 'book.snapshot.json'), text);

                const response = await getSnapshot(request(SNAPSHOT_URL));

                expect(response.status).toBe(503);
            },
        );
    });

    describe('GET /api/book/snapshot and a book that changed', () => {
        it('looks for a newer text in the background and answers at once', async () => {
            await writeSnapshot(sampleSnapshot());
            hasTried.mockReturnValue(new Promise(() => null));

            const response = await getSnapshot(request(SNAPSHOT_URL));

            expect(response.status).toBe(200);
            await vi.waitFor(() => {
                expect(hasTried).toHaveBeenCalledOnce();
            });
        });
    });

    describe('GET /api/book/snapshot during a build', () => {
        it.each([true, false])(
            'says whether a build runs (%s), also when nothing changed',
            async (isBusy) => {
                await writeSnapshot(sampleSnapshot());
                vi.stubGlobal('bookBuildQueue', { isBusy });

                const first = await getSnapshot(request(SNAPSHOT_URL));
                const unchanged = await getSnapshot(
                    request(SNAPSHOT_URL, {
                        'if-none-match': first.headers.get('etag') ?? '',
                    }),
                );

                expect(unchanged.status).toBe(304);
                expect(
                    [first, unchanged].map(({ headers }) =>
                        headers.get(BUILDING_HEADER),
                    ),
                ).toEqual([String(isBusy), String(isBusy)]);
                vi.unstubAllGlobals();
            },
        );

        it('still names a build that ended while the answer was put together', async () => {
            await writeSnapshot(sampleSnapshot());
            const queue = { isBusy: true };
            vi.stubGlobal('bookBuildQueue', queue);
            storedOrder.mockImplementation(() => {
                queue.isBusy = false;
                return Promise.resolve(VERSION_A);
            });

            const response = await getSnapshot(request(SNAPSHOT_URL));

            expect(response.headers.get(BUILDING_HEADER)).toBe('true');
        });
    });

    describe('GET /api/book/snapshot and the order of the book', () => {
        it('names the stored order with every answer', async () => {
            const missing = await getSnapshot(request(SNAPSHOT_URL));
            await writeSnapshot(sampleSnapshot());
            const first = await getSnapshot(request(SNAPSHOT_URL));
            const unchanged = await getSnapshot(
                request(SNAPSHOT_URL, {
                    'if-none-match': first.headers.get('etag') ?? '',
                }),
            );

            expect(
                [missing, first, unchanged].map(({ headers, status }) => [
                    status,
                    headers.get(ORDER_HEADER),
                ]),
            ).toEqual([
                [404, VERSION_A],
                [200, VERSION_A],
                [304, VERSION_A],
            ]);
        });

        it('sends an empty one when there is none, so that a stored copy forgets the old one', async () => {
            storedOrder.mockResolvedValue(null);

            const response = await getSnapshot(request(SNAPSHOT_URL));

            expect(response.headers.get(ORDER_HEADER)).toBe('');
        });

        it('says that something is wrong when the database does not answer', async () => {
            const log = vi.spyOn(console, 'error').mockReturnValue();
            storedOrder.mockRejectedValue(new Error('no database'));
            await writeSnapshot(sampleSnapshot());

            const response = await getSnapshot(request(SNAPSHOT_URL));

            expect(response.status).toBe(500);
            expect(log).toHaveBeenCalledOnce();
            log.mockRestore();
        });
    });

    describe('HEAD /api/book/snapshot', () => {
        it('reports the ETag without sending the snapshot', async () => {
            await writeSnapshot(sampleSnapshot());

            const response = await headSnapshot(request(SNAPSHOT_URL));
            const etag = response.headers.get('etag') ?? '';
            const unchanged = await headSnapshot(
                request(SNAPSHOT_URL, { 'if-none-match': etag }),
            );

            expect(response.status).toBe(200);
            expect(await response.text()).toBe('');
            expect(etag).not.toBe('');
            expect(unchanged.status).toBe(304);
        });

        it('answers 404 before the first build', async () => {
            const response = await headSnapshot(request(SNAPSHOT_URL));
            expect(response.status).toBe(404);
        });
    });

    describe('GET /api/book/pdf/[version]', () => {
        it('streams a stored version that the browser must ask for again', async () => {
            await writePdf(VERSION_A);

            const response = await pdfRequest(VERSION_A);

            expect(response.status).toBe(200);
            expect(response.headers.get('content-type')).toBe(
                'application/pdf',
            );
            expect(response.headers.get('cache-control')).toBe(
                'private, no-cache',
            );
            expect(response.headers.get('content-length')).toBe(
                String(PDF_BYTES.length),
            );
            expect(response.headers.get('etag')).toBe(`"${VERSION_A}"`);
            expect(await response.text()).toBe(PDF_BYTES);
        });

        it('answers 304 when the browser already has that version', async () => {
            await writePdf(VERSION_A);

            const response = await pdfRequest(VERSION_A, {
                'if-none-match': `"${VERSION_A}"`,
            });

            expect(response.status).toBe(304);
            expect(response.headers.get('cache-control')).toContain('no-cache');
        });

        it.each([
            '..%2F..%2Fetc%2Fpasswd',
            'abc',
            'A'.repeat(64),
            'c'.repeat(41),
            'c'.repeat(63),
        ])('rejects the malformed version %j', async (version) => {
            const response = await pdfRequest(version);
            expect(response.status).toBe(400);
        });

        it('streams a highlighted copy of the book by its 40-character id', async () => {
            const highlighted = 'c'.repeat(40);
            await mkdir(path.join(root, 'search'), { recursive: true });
            await writeFile(
                path.join(root, 'search', `${highlighted}.pdf`),
                PDF_BYTES,
            );

            const response = await pdfRequest(highlighted);

            expect(response.status).toBe(200);
            expect(response.headers.get('cache-control')).toContain('no-cache');
            expect(await response.text()).toBe(PDF_BYTES);
        });

        it('answers 404 for a version that was pruned or never built', async () => {
            const response = await pdfRequest('b'.repeat(64));
            expect(response.status).toBe(404);
        });
    });
});
