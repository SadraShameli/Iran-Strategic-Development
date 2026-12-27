import { tmpdir } from 'node:os';
import path from 'node:path';

import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { z } from 'zod';
import type { StubSession } from '~tests/stubs/betterAuth';
import type { SampleDatabase } from '~tests/stubs/sampleBook';
import {
    DATABASE_TIMEOUT_MS,
    emptyTables,
    startSiteDatabase,
} from '~tests/stubs/siteDatabase';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import {
    alreadyWritten,
    entryGone,
    manifestChanged,
} from '~/lib/book/editing/editRefusals';
import { RevisionKind } from '~/lib/book/revisionKind';
import {
    type BuildInfo,
    BuildState,
    EntryKind,
    MEMBER_HEADER,
} from '~/lib/book/snapshot';
import { sha256Of } from '~/server/book/atomicFiles';
import { BookHistory } from '~/server/book/BookHistory';
import { ContentStore } from '~/server/book/ContentStore';

const SITE = 'https://book.example.org';
const NEVER_BUILT = path.join(tmpdir(), 'editing-routes-never-build');
const HOST = 'book.example.org';
const BOOK = `title: باغ
contents:
    - part: بخش یک
      chapters:
          - part-1/one.md
          - planned: دوم
`;
const ONE = '# یکم\n\nمتن.\n';
const FILE = 'content/book/part-1/one.md';
const MANIFEST_FILE = 'content/book/book.yml';
const JSON_TYPE = { 'content-type': 'application/json' };
const FROM_PAGE = {
    ...JSON_TYPE,
    [MEMBER_HEADER]: 'gardener',
    host: HOST,
    origin: SITE,
    'sec-fetch-site': 'same-origin',
};
const IMPORTED = { author: 'import', kind: RevisionKind.Imported };
const MEMBER: StubSession = {
    user: { email: 'gardener@example.org', id: 'gardener', name: 'باغبان' },
};
const BUILD: BuildInfo = {
    diagnostics: [],
    durationMs: 1,
    finishedAt: '2026-12-01T08:00:00.000Z',
    sourceSha: 'sha',
    state: BuildState.Succeeded,
};
const isDockerReady = await ThrowawayPostgres.isAvailable();

function get(route: string, params: Record<string, string> = {}): Request {
    return new Request(
        `${SITE}/api/book/${route}?${new URLSearchParams(params).toString()}`,
    );
}

async function loadRoutes() {
    const [content, check, start, structure, history, diff, restore, newBook] =
        await Promise.all([
            import('~/app/api/book/content/route'),
            import('~/app/api/book/check/route'),
            import('~/app/api/book/chapters/start/route'),
            import('~/app/api/book/structure/route'),
            import('~/app/api/book/history/route'),
            import('~/app/api/book/diff/route'),
            import('~/app/api/book/restore/route'),
            import('~/app/api/book/start/route'),
        ]);
    return {
        check: check.POST,
        diff: diff.GET,
        history: history.GET,
        readContent: content.GET,
        restore: restore.POST,
        startBook: newBook.POST,
        startChapter: start.POST,
        structure: structure.POST,
        writeContent: content.PUT,
    };
}

function send(
    route: string,
    method: string,
    body: unknown,
    headers: Record<string, string> = FROM_PAGE,
): Request {
    return new Request(`${SITE}/api/book/${route}`, {
        body: new TextEncoder().encode(
            typeof body === 'string' ? body : JSON.stringify(body),
        ),
        headers,
        method,
    });
}

describe.skipIf(!isDockerReady)(
    'the editing routes on the hosted site (needs Docker)',
    () => {
        let database: SampleDatabase;
        let store: ContentStore;
        let routes: Awaited<ReturnType<typeof loadRoutes>>;
        let revision: string;
        const requestBuild = vi.fn(() => Promise.resolve(BUILD));

        beforeAll(async () => {
            database = await startSiteDatabase();
            store = new ContentStore(database.queries);
            vi.stubEnv('NODE_ENV', 'production');
            vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32));
            vi.stubEnv('BETTER_AUTH_URL', SITE);
            const [{ getSession }, { BuildQueue }] = await Promise.all([
                import('~tests/stubs/betterAuth'),
                import('~/server/book/BuildQueue'),
            ]);
            getSession.mockResolvedValue(MEMBER);
            vi.spyOn(BuildQueue.prototype, 'request').mockImplementation(
                requestBuild,
            );
            routes = await loadRoutes();
        }, DATABASE_TIMEOUT_MS);

        beforeEach(async () => {
            vi.stubEnv('NODE_ENV', 'production');
            vi.stubEnv('BOOK_OUTPUT_DIRECTORY', NEVER_BUILT);
            await emptyTables(database.queries);
            await store.write(MANIFEST_FILE, BOOK, null, IMPORTED);
            await store.write(FILE, ONE, null, IMPORTED);
            const versions = await new BookHistory(database.queries).versions(
                FILE,
            );
            revision = versions[0]?.revision ?? '';
            requestBuild.mockClear();
        });

        afterEach(() => {
            vi.unstubAllEnvs();
        });

        afterAll(async () => {
            vi.restoreAllMocks();
            await database.stop();
        }, DATABASE_TIMEOUT_MS);

        const textOf = async (file: string): Promise<null | string> => {
            const stored = await store.read(file);
            return stored?.text ?? null;
        };
        const newestAuthor = async (
            file: string,
        ): Promise<string | undefined> => {
            const versions = await new BookHistory(database.queries).versions(
                file,
            );
            return versions[0]?.author;
        };

        const startSecond = (guard: object) =>
            routes.startChapter(
                send('chapters/start', 'POST', {
                    entry: { kind: 'chapter', number: 2 },
                    ...guard,
                }),
            );
        const change = (operation: object, manifestSha = sha256Of(BOOK)) =>
            routes.structure(
                send('structure', 'POST', {
                    expect: {},
                    manifestSha,
                    ...operation,
                }),
            );

        describe('/api/book/content', () => {
            it('lists and reads files', async () => {
                const listed = await routes.readContent(get('content'));
                const read = await routes.readContent(
                    get('content', { file: FILE }),
                );

                expect(await listed.json()).toEqual({
                    files: [MANIFEST_FILE, FILE],
                    looseNotes: {},
                    removed: [],
                    titles: {},
                });
                expect(await read.json()).toEqual({
                    file: FILE,
                    sha256: sha256Of(ONE),
                    text: ONE,
                });
                expect(read.headers.get('cache-control')).toBe('no-store');
            });

            it('answers 304 to a reader who has the text, without reading it', async () => {
                const first = await routes.readContent(
                    get('content', { file: FILE }),
                );
                const etag = first.headers.get('etag') ?? '';
                const again = () => {
                    const request = get('content', { file: FILE });
                    request.headers.set('if-none-match', etag);
                    return routes.readContent(request);
                };
                const read = vi.spyOn(ContentStore.prototype, 'read');

                const unchanged = await again();
                expect(etag).toBe(`"${sha256Of(ONE)}"`);
                expect(unchanged.status).toBe(304);
                expect(unchanged.headers.get('etag')).toBe(etag);
                expect(unchanged.headers.get('cache-control')).toBe('no-store');
                expect(await unchanged.text()).toBe('');
                expect(read).not.toHaveBeenCalled();
                read.mockRestore();

                await store.write(FILE, '# نو\n', sha256Of(ONE), IMPORTED);
                const changed = await again();
                expect(changed.status).toBe(200);
                expect(changed.headers.get('etag')).toBe(
                    `"${sha256Of('# نو\n')}"`,
                );
                expect(await changed.json()).toMatchObject({ text: '# نو\n' });

                await store.discard(FILE, sha256Of('# نو\n'), 'همسایه');
                const gone = await again();
                expect(gone.status).toBe(404);
            });

            it('names the files that were removed, so their history can be found', async () => {
                await store.discard(FILE, sha256Of(ONE), 'همسایه');

                const listed = await routes.readContent(get('content'));

                expect(await listed.json()).toEqual({
                    files: [MANIFEST_FILE],
                    looseNotes: {},
                    removed: [FILE],
                    titles: {},
                });
            });

            it('saves in the name of the member and requests a build', async () => {
                const saved = await routes.writeContent(
                    send('content', 'PUT', {
                        file: FILE,
                        sha256: sha256Of(ONE),
                        text: '# یکم\n\nتازه.\n',
                    }),
                );

                expect(saved.status).toBe(200);
                expect(await saved.json()).toEqual({
                    file: FILE,
                    sha256: sha256Of('# یکم\n\nتازه.\n'),
                });
                await expect(textOf(FILE)).resolves.toBe('# یکم\n\nتازه.\n');
                await expect(newestAuthor(FILE)).resolves.toBe('باغبان');
                expect(requestBuild).toHaveBeenCalledOnce();
            });

            it('creates a file that is not there yet', async () => {
                const file = 'content/book/new.md';

                const created = await routes.writeContent(
                    send('content', 'PUT', {
                        file,
                        sha256: null,
                        text: '# نو\n',
                    }),
                );

                expect(created.status).toBe(200);
                const versions = await new BookHistory(
                    database.queries,
                ).versions(file);
                expect(versions.map(({ kind }) => kind)).toEqual([
                    RevisionKind.Created,
                ]);
            });

            it('answers 404 for a missing file, 400 for a forbidden path or body, and 409 with the current text for a stale save', async () => {
                const missing = await routes.readContent(
                    get('content', { file: 'content/book/none.md' }),
                );
                const forbidden = await routes.readContent(
                    get('content', { file: 'content/secret.md' }),
                );
                const refusedBodies = await Promise.all(
                    [
                        '{',
                        { file: FILE, text: 'x' },
                        { file: FILE, sha256: 'short', text: 'x' },
                        { file: FILE, sha256: sha256Of(ONE), text: 'a\0b' },
                        { extra: 1, file: FILE, sha256: null, text: 'x' },
                        { file: 'content/secret.md', sha256: null, text: 'x' },
                    ].map((body) =>
                        routes.writeContent(send('content', 'PUT', body)),
                    ),
                );
                const stale = await routes.writeContent(
                    send('content', 'PUT', {
                        file: FILE,
                        sha256: sha256Of('old'),
                        text: 'x',
                    }),
                );

                expect([
                    missing.status,
                    forbidden.status,
                    stale.status,
                ]).toEqual([404, 400, 409]);
                expect(refusedBodies.map(({ status }) => status)).toEqual(
                    refusedBodies.map(() => 400),
                );
                expect(await stale.json()).toMatchObject({
                    current: { sha256: sha256Of(ONE), text: ONE },
                    file: FILE,
                });
                expect(requestBuild).not.toHaveBeenCalled();
            });

            it('answers 413 for a text that is too long, and keeps the saved one', async () => {
                const response = await routes.writeContent(
                    send('content', 'PUT', {
                        file: FILE,
                        sha256: sha256Of(ONE),
                        text: 'ا'.repeat(5_000_001),
                    }),
                );

                expect(response.status).toBe(413);
                await expect(textOf(FILE)).resolves.toBe(ONE);
            });
        });

        describe('/api/book/check', () => {
            it('checks unsaved text without saving it, and refuses paths outside the book', async () => {
                const checked = await routes.check(
                    send('check', 'POST', {
                        file: FILE,
                        text: '# یکم\n\nكتاب.\n',
                    }),
                );
                const outside = await routes.check(
                    send('check', 'POST', { file: 'x.md', text: '' }),
                );

                expect(checked.status).toBe(200);
                expect(await checked.json()).toMatchObject({
                    problems: [{ code: 'arabic-letters', file: FILE, line: 3 }],
                });
                expect(outside.status).toBe(400);
                await expect(textOf(FILE)).resolves.toBe(ONE);
            });

            it('reports a stored book.yml that cannot be read', async () => {
                await store.write(
                    MANIFEST_FILE,
                    'title: [\n',
                    sha256Of(BOOK),
                    IMPORTED,
                );

                const checked = await routes.check(
                    send('check', 'POST', { file: FILE, text: ONE }),
                );

                expect(await checked.json()).toMatchObject({
                    problems: [{ code: 'manifest', file: MANIFEST_FILE }],
                });
            });
        });

        describe('/api/book/start', () => {
            const NAMES = { chapter: 'خاک', title: 'باغ من' };
            it('starts a book in the name of the member and requests a build', async () => {
                await emptyTables(database.queries);

                const started = await routes.startBook(
                    send('start', 'POST', NAMES),
                );
                const file = 'content/book/chapters/khak.md';

                expect(started.status).toBe(200);
                expect(await started.json()).toEqual({
                    file,
                    manifestSha: sha256Of((await textOf(MANIFEST_FILE)) ?? ''),
                });
                await expect(newestAuthor(file)).resolves.toBe('باغبان');
                expect(requestBuild).toHaveBeenCalledOnce();
            });

            it('refuses a request from another site', async () => {
                const response = await routes.startBook(
                    send('start', 'POST', NAMES, {
                        ...FROM_PAGE,
                        origin: 'https://evil.example',
                        'sec-fetch-site': 'cross-site',
                    }),
                );

                expect(response.status).toBe(403);
            });

            it('refuses a second book and a book without names', async () => {
                const second = await routes.startBook(
                    send('start', 'POST', NAMES),
                );
                const nameless = await routes.startBook(
                    send('start', 'POST', { ...NAMES, title: ' ' }),
                );

                const wronglyTranslated = await Promise.all(
                    [{ fa: 'باغ' }, { en: ' ' }, { de: 'Garten' }].map(
                        (titles) =>
                            routes.startBook(
                                send('start', 'POST', { ...NAMES, titles }),
                            ),
                    ),
                );

                expect([second.status, nameless.status]).toEqual([409, 400]);
                expect(wronglyTranslated.map(({ status }) => status)).toEqual([
                    400, 400, 400,
                ]);
                expect(requestBuild).not.toHaveBeenCalled();
            });
        });

        describe('/api/book/chapters/start', () => {
            it('starts a planned chapter in the name of the member and requests a build', async () => {
                const started = await startSecond({
                    expect: { title: 'دوم' },
                    manifestSha: sha256Of(BOOK),
                });
                const file = 'content/book/bkhsh-yk/dum.md';

                expect(started.status).toBe(200);
                expect(await started.json()).toEqual({
                    file,
                    manifestSha: sha256Of((await textOf(MANIFEST_FILE)) ?? ''),
                });
                await expect(textOf(file)).resolves.toBe('# دوم\n');
                await expect(newestAuthor(file)).resolves.toBe('باغبان');
                await expect(newestAuthor(MANIFEST_FILE)).resolves.toBe(
                    'باغبان',
                );
                expect(requestBuild).toHaveBeenCalledOnce();
            });

            it('explains what it cannot start', async () => {
                const written = await routes.startChapter(
                    send('chapters/start', 'POST', {
                        entry: { kind: 'chapter', number: 1 },
                        expect: { file: FILE },
                        manifestSha: sha256Of(BOOK),
                    }),
                );
                const unguarded = await startSecond({});

                expect([written.status, unguarded.status]).toEqual([400, 400]);
                expect(await written.json()).toEqual({
                    ...alreadyWritten(
                        { kind: EntryKind.Chapter, number: 1 },
                        'part-1/one.md',
                    ),
                });
            });

            it('answers 409 with the current book.yml sha when the page is out of date', async () => {
                const outdated = await Promise.all([
                    startSecond({
                        expect: { title: 'دوم' },
                        manifestSha: sha256Of('old'),
                    }),
                    startSecond({
                        expect: { title: 'سوم' },
                        manifestSha: sha256Of(BOOK),
                    }),
                ]);

                expect(outdated.map(({ status }) => status)).toEqual([
                    409, 409,
                ]);
                for (const response of outdated) {
                    expect(await response.json()).toEqual({
                        current: { manifestSha: sha256Of(BOOK) },
                        ...manifestChanged(),
                    });
                }
                await expect(textOf(MANIFEST_FILE)).resolves.toBe(BOOK);
                expect(requestBuild).not.toHaveBeenCalled();
            });
        });

        describe('/api/book/structure', () => {
            it('inserts, then rejects impossible, malformed and unguarded operations', async () => {
                const inserted = await change({
                    entry: { kind: 'part', title: 'بخش دو' },
                    op: 'insert',
                    placement: { position: 'end' },
                });
                const text = (await textOf(MANIFEST_FILE)) ?? '';
                const impossible = await change(
                    {
                        entry: { kind: 'chapter', number: 1 },
                        expect: { file: FILE },
                        op: 'move',
                        placement: {
                            position: 'before',
                            target: { kind: 'chapter', number: 45 },
                        },
                    },
                    sha256Of(text),
                );
                const malformed = await change({ op: 'shuffle' });
                const unguarded = await routes.structure(
                    send('structure', 'POST', {
                        entry: { kind: 'chapter', number: 1 },
                        op: 'remove',
                    }),
                );

                expect(inserted.status).toBe(200);
                expect(await inserted.json()).toEqual({
                    manifestSha: sha256Of(text),
                });
                expect(text).toContain(
                    '    - part: بخش دو\n      chapters: []\n',
                );
                await expect(newestAuthor(MANIFEST_FILE)).resolves.toBe(
                    'باغبان',
                );
                expect(await impossible.json()).toEqual({
                    ...entryGone({ kind: EntryKind.Chapter, number: 45 }),
                });
                expect([
                    impossible.status,
                    malformed.status,
                    unguarded.status,
                ]).toEqual([400, 400, 400]);
                expect(requestBuild).toHaveBeenCalledOnce();
            });

            it('answers 409 with the current book.yml sha when the page is out of date', async () => {
                const stale = await change(
                    {
                        entry: { kind: 'chapter', number: 1 },
                        expect: { file: FILE },
                        op: 'remove',
                    },
                    sha256Of('old'),
                );

                expect(stale.status).toBe(409);
                expect(await stale.json()).toEqual({
                    current: { manifestSha: sha256Of(BOOK) },
                    ...manifestChanged(),
                });
                await expect(textOf(MANIFEST_FILE)).resolves.toBe(BOOK);
            });
        });

        const edited = async (body: object, manifestSha: string) => {
            const response = await routes.structure(
                send('structure', 'POST', {
                    expect: {},
                    manifestSha,
                    ...body,
                }),
            );
            return z
                .object({ manifestSha: z.string() })
                .parse(await response.json()).manifestSha;
        };

        describe('/api/book/structure, back and forth', () => {
            it('takes a text out, undoes that, and puts it back somewhere else', async () => {
                const first = sha256Of(BOOK);
                const remove = {
                    entry: { kind: 'chapter', number: 1 },
                    expect: { file: FILE },
                    op: 'remove',
                };

                const removed = await edited(remove, first);
                await expect(textOf(MANIFEST_FILE)).resolves.not.toContain(
                    'one.md',
                );
                const undone = await edited({ op: 'undo', to: first }, removed);
                expect(undone).toBe(first);

                const again = await edited(remove, undone);
                await edited(
                    {
                        entry: { file: FILE, kind: 'chapter' },
                        op: 'put-back',
                        placement: { position: 'end' },
                    },
                    again,
                );
                await expect(textOf(MANIFEST_FILE)).resolves.toMatch(
                    /one\.md\n$/u,
                );
            });

            it('renames a written chapter and undoes that', async () => {
                const renamed = await change({
                    entry: { kind: 'chapter', number: 1 },
                    expect: { file: FILE },
                    op: 'rename',
                    title: 'نخستین',
                });
                const text = {
                    after: sha256Of('# نخستین\n\nمتن.\n'),
                    before: sha256Of(ONE),
                    file: FILE,
                };

                expect(await renamed.json()).toEqual({
                    manifestSha: sha256Of(BOOK),
                    text,
                });
                const undone = await change({
                    op: 'undo',
                    text,
                    to: sha256Of(BOOK),
                });
                const outside = await change({
                    op: 'undo',
                    text: { ...text, file: 'content/secret.md' },
                    to: sha256Of(BOOK),
                });

                expect([undone.status, outside.status]).toEqual([200, 400]);
                await expect(textOf(FILE)).resolves.toBe(ONE);
            });
        });

        describe('/api/book/history, /api/book/diff and /api/book/restore', () => {
            it('lists versions, compares them with the current text and restores one', async () => {
                const rewritten = '# یکم\n\nبازنویسی.\n';
                await store.write(FILE, rewritten, sha256Of(ONE), {
                    author: 'همسایه',
                    kind: RevisionKind.Saved,
                });

                const versions = await routes.history(
                    get('history', { file: FILE }),
                );
                const compared = await routes.diff(
                    get('diff', { file: FILE, from: revision }),
                );
                const restored = await routes.restore(
                    send('restore', 'POST', {
                        file: FILE,
                        revision,
                        sha256: sha256Of(rewritten),
                    }),
                );

                expect(await versions.json()).toMatchObject({
                    file: FILE,
                    versions: [
                        { author: 'همسایه', subject: 'Saved' },
                        { revision, subject: 'Imported' },
                    ],
                });
                expect(await compared.json()).toMatchObject({
                    after: rewritten,
                    before: ONE,
                    to: null,
                });
                expect(restored.status).toBe(200);
                await expect(textOf(FILE)).resolves.toBe(ONE);
                await expect(newestAuthor(FILE)).resolves.toBe('باغبان');
                expect(requestBuild).toHaveBeenCalledOnce();
            });

            it('brings a text back that somebody removed while its history was open', async () => {
                await store.discard(FILE, sha256Of(ONE), 'همسایه');
                const restore = (sha256: null | string) =>
                    routes.restore(
                        send('restore', 'POST', {
                            file: FILE,
                            revision,
                            sha256,
                        }),
                    );

                const refused = await restore(sha256Of(ONE));
                expect(refused.status).toBe(409);
                expect(await refused.json()).toMatchObject({ current: null });
                await expect(textOf(FILE)).resolves.toBeNull();

                const restored = await restore(null);
                expect(restored.status).toBe(200);
                await expect(textOf(FILE)).resolves.toBe(ONE);
                await expect(newestAuthor(FILE)).resolves.toBe('باغبان');
            });

            it('answers 400, 404 and 409 where they apply', async () => {
                const nowhere = 'content/book/none.md';
                await store.write(FILE, '# دیگر\n', sha256Of(ONE), IMPORTED);
                const restore = (file: string, sha256: null | string) =>
                    routes.restore(
                        send('restore', 'POST', { file, revision, sha256 }),
                    );
                const responses = await Promise.all([
                    routes.history(get('history', { file: '../x.md' })),
                    routes.history(get('history')),
                    routes.diff(get('diff', { file: FILE, from: 'HEAD' })),
                    routes.diff(get('diff', { file: nowhere, from: revision })),
                    restore(nowhere, null),
                    restore(FILE, sha256Of('old')),
                ]);

                expect(responses.map(({ status }) => status)).toEqual([
                    400, 400, 400, 404, 404, 409,
                ]);
                expect(requestBuild).not.toHaveBeenCalled();
            });
        });

        describe('writing routes and other sites', () => {
            const WRITES = [
                [
                    'writeContent',
                    'content',
                    'PUT',
                    () => ({
                        file: FILE,
                        sha256: sha256Of(ONE),
                        text: '# دیگر\n',
                    }),
                ],
                ['check', 'check', 'POST', () => ({ file: FILE, text: ONE })],
                [
                    'startChapter',
                    'chapters/start',
                    'POST',
                    () => ({
                        entry: { kind: 'chapter', number: 2 },
                        expect: { title: 'دوم' },
                        manifestSha: sha256Of(BOOK),
                    }),
                ],
                [
                    'structure',
                    'structure',
                    'POST',
                    () => ({
                        entry: { kind: 'chapter', number: 1 },
                        expect: { file: FILE },
                        manifestSha: sha256Of(BOOK),
                        op: 'remove',
                    }),
                ],
                [
                    'restore',
                    'restore',
                    'POST',
                    () => ({ file: FILE, revision, sha256: sha256Of(ONE) }),
                ],
            ] as const;

            it.each(WRITES)(
                '%s refuses what is not JSON and what another site sends',
                async (route, name, method, body) => {
                    const refused: Record<string, string>[] = [
                        { [MEMBER_HEADER]: FROM_PAGE[MEMBER_HEADER] },
                        { ...FROM_PAGE, 'content-type': 'text/plain' },
                        { ...FROM_PAGE, 'sec-fetch-site': 'cross-site' },
                        { ...FROM_PAGE, 'sec-fetch-site': 'same-site' },
                        { ...FROM_PAGE, origin: 'https://evil.example' },
                        {
                            ...FROM_PAGE,
                            host: 'evil.example',
                            origin: 'https://evil.example',
                        },
                        { ...FROM_PAGE, origin: 'http://localhost:3000' },
                    ];

                    const responses = await Promise.all(
                        refused.map((headers) =>
                            routes[route](send(name, method, body(), headers)),
                        ),
                    );

                    expect(responses.map(({ status }) => status)).toEqual([
                        415, 415, 403, 403, 403, 403, 403,
                    ]);
                    await expect(textOf(MANIFEST_FILE)).resolves.toBe(BOOK);
                    await expect(textOf(FILE)).resolves.toBe(ONE);
                    expect(requestBuild).not.toHaveBeenCalled();
                },
            );

            it.each(WRITES)(
                '%s lets the pages of the site through',
                async (route, name, method, body) => {
                    const response = await routes[route](
                        send(name, method, body(), {
                            ...FROM_PAGE,
                            'content-type': 'application/json; charset=utf-8',
                        }),
                    );

                    expect(response.status).toBe(200);
                },
            );
        });
    },
);
