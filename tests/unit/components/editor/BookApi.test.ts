import { describe, expect, it } from 'vitest';

import {
    BookApi,
    SaveOutcomeKind,
    StructureOutcomeKind,
} from '~/components/editor/BookApi';
import { Severity } from '~/lib/book/checks/Check';
import {
    PlacementPosition,
    StructureOp,
} from '~/lib/book/editing/structureEdits';
import { RevisionKind } from '~/lib/book/revisionKind';
import { BuildState, EntryKind, MEMBER_HEADER } from '~/lib/book/snapshot';
import { FailureKind } from '~/lib/request/requestFailure';

interface Sent {
    readonly body: unknown;
    readonly method: string;
    readonly url: string;
}

const SHA = 'a'.repeat(64);
const NEXT_SHA = 'b'.repeat(64);
const MANIFEST = 'content/book/book.yml';
const REMOVED = 'content/book/greenhouse.md';
const FILE = 'content/book/part-2/vision.md';

function fakeServer(respond: (request: Sent) => Response): {
    readonly api: BookApi;
    readonly sent: Sent[];
} {
    const sent: Sent[] = [];
    const api = new BookApi(async (input, init) => {
        const body: unknown =
            typeof init?.body === 'string' ? JSON.parse(init.body) : null;
        const request = {
            body,
            method: init?.method ?? 'GET',
            url: input,
        };
        sent.push(request);
        return respond(request);
    });
    return { api, sent };
}

function json(body: unknown, status = 200): Response {
    return Response.json(body, { status });
}

describe('BookApi', () => {
    it('lists and reads files', async () => {
        const { api, sent } = fakeServer((request) =>
            json(
                request.url.includes('file=')
                    ? { file: FILE, sha256: SHA, text: '# پشت‌بام\n' }
                    : { files: [MANIFEST, FILE], removed: [REMOVED] },
            ),
        );

        expect(await api.files()).toEqual({
            files: [MANIFEST, FILE],
            looseNotes: {},
            removed: [REMOVED],
            titles: {},
        });
        expect(await api.read(FILE)).toEqual({
            sha256: SHA,
            text: '# پشت‌بام\n',
        });
        expect(sent[1]?.url).toBe(
            `/api/book/content?file=${encodeURIComponent(FILE)}`,
        );
    });

    it('reads the line breaks of every system as the editor writes them', async () => {
        const stored = { sha256: SHA, text: '# باغ\r\n\r\nخاک\rآب\n' };
        const { api } = fakeServer(({ method }) =>
            method === 'GET' ? json(stored) : json({ current: stored }, 409),
        );
        const opened = { sha256: SHA, text: '# باغ\n\nخاک\nآب\n' };

        expect(await api.read(FILE)).toEqual(opened);
        expect(await api.save(FILE, 'متن', NEXT_SHA)).toEqual({
            current: opened,
            kind: SaveOutcomeKind.Conflict,
        });
    });

    it('reads a text again only when it is no longer the known one', async () => {
        const known = { sha256: SHA, text: '# پشت‌بام\n' };
        const answers = [
            new Response(null, { status: 304 }),
            json({ sha256: NEXT_SHA, text: '# باغ\n' }),
            json(known),
        ];
        const asked: (null | string)[] = [];
        const api = new BookApi((_url, init) => {
            expect(init?.cache).toBe('no-store');
            asked.push(new Headers(init?.headers).get('if-none-match'));
            return Promise.resolve(answers.shift() ?? Response.error());
        });

        expect(await api.read(FILE, known)).toBe(known);
        expect(await api.read(FILE, known)).toEqual({
            sha256: NEXT_SHA,
            text: '# باغ\n',
        });
        expect(await api.read(FILE)).toEqual(known);
        expect(asked).toEqual([`"${SHA}"`, `"${SHA}"`, null]);
    });

    it('uses a text it asked for ahead once, and never after a save', async () => {
        const { api, sent } = fakeServer(() =>
            json({ sha256: SHA, text: '# باغ\n' }),
        );
        const asked = () =>
            sent.filter(({ url }) => url.includes('content?file=')).length;

        api.prepare(FILE);
        await expect(api.read(FILE)).resolves.toMatchObject({ sha256: SHA });
        expect(asked()).toBe(1);

        api.prepare(FILE);
        await api.save(FILE, '# باغ\n', SHA);
        await api.read(FILE);
        expect(asked()).toBe(3);
    });

    it('reads a missing file as nothing', async () => {
        const { api } = fakeServer(() =>
            json({ error: 'does not exist yet.' }, 404),
        );

        expect(await api.read(FILE)).toBeNull();
    });

    it('saves against the sha it read and reports a conflict', async () => {
        const { api, sent } = fakeServer((request) =>
            (request.body as { sha256: string }).sha256 === SHA
                ? json({ file: FILE, sha256: NEXT_SHA })
                : json(
                      {
                          current: { sha256: NEXT_SHA, text: 'تازه' },
                          error: 'changed',
                          file: FILE,
                      },
                      409,
                  ),
        );

        expect(await api.save(FILE, 'متن', SHA)).toEqual({
            kind: SaveOutcomeKind.Saved,
            sha256: NEXT_SHA,
        });
        expect(await api.save(FILE, 'متن', 'c'.repeat(64))).toEqual({
            current: { sha256: NEXT_SHA, text: 'تازه' },
            kind: SaveOutcomeKind.Conflict,
        });
        expect(sent[0]).toEqual({
            body: { file: FILE, sha256: SHA, text: 'متن' },
            method: 'PUT',
            url: '/api/book/content',
        });
    });

    it('checks a draft', async () => {
        const problem = {
            code: 'arabic-letters',
            file: FILE,
            line: 3,
            message: 'uses Arabic ي or ك',
            severity: Severity.Warning,
        };
        const { api, sent } = fakeServer(() => json({ problems: [problem] }));

        expect(await api.check(FILE, 'متن')).toEqual([problem]);
        expect(sent[0]).toMatchObject({
            body: { file: FILE, text: 'متن' },
            method: 'POST',
            url: '/api/book/check',
        });
    });

    it('reads the history and a diff, and restores a version', async () => {
        const version = {
            author: 'Reader',
            date: '2026-10-09T10:00:00+03:30',
            kind: RevisionKind.Saved,
            revision: 'abc1234',
        };
        const { api, sent } = fakeServer((request) => {
            if (request.url.startsWith('/api/book/history')) {
                return json({ file: FILE, versions: [version] });
            }
            if (request.url.startsWith('/api/book/diff')) {
                return json({
                    after: 'تازه',
                    before: 'کهنه',
                    file: FILE,
                    from: 'abc1234',
                    to: null,
                });
            }
            return json({ file: FILE, sha256: NEXT_SHA });
        });

        expect(await api.history(FILE)).toEqual({
            hasOlder: false,
            versions: [{ ...version, change: null }],
        });
        expect(await api.diff(FILE, 'abc1234')).toEqual({
            after: 'تازه',
            before: 'کهنه',
        });
        expect(await api.restore(FILE, 'abc1234', SHA)).toEqual({
            kind: SaveOutcomeKind.Saved,
            sha256: NEXT_SHA,
        });
        expect(sent[1]?.url).toBe(
            `/api/book/diff?file=${encodeURIComponent(FILE)}&from=abc1234`,
        );
        expect(sent[2]?.body).toEqual({
            file: FILE,
            revision: 'abc1234',
            sha256: SHA,
        });
    });

    it('asks for a build and reads how it went', async () => {
        const build = {
            diagnostics: [],
            durationMs: 900,
            finishedAt: '2026-10-10T08:00:00.000Z',
            state: BuildState.Succeeded,
        };
        const { api, sent } = fakeServer(() => json({ build }));

        expect(await api.build()).toEqual(build);
        expect(sent).toEqual([
            { body: {}, method: 'POST', url: '/api/book/build' },
        ]);
    });

    it('names the member of the page with every write', async () => {
        const named: (null | string)[] = [];
        const api = new BookApi((_input, init) => {
            named.push(new Headers(init?.headers).get(MEMBER_HEADER));
            return Promise.resolve(json({ sha256: NEXT_SHA }));
        }, 'mina');

        await api.save(FILE, 'متن', SHA);
        await api.restore(FILE, '1', SHA);

        expect(named).toEqual(['mina', 'mina']);
    });

    it('refuses an answer to another member', async () => {
        const answers = ['mina', null, 'gardener'].map((member) =>
            Response.json(
                { sha256: SHA, text: '# باغ\n' },
                { headers: member === null ? {} : { [MEMBER_HEADER]: member } },
            ),
        );
        const api = new BookApi(
            () => Promise.resolve(answers.shift() ?? Response.error()),
            'mina',
        );

        await expect(api.read(FILE)).resolves.not.toBeNull();
        await expect(api.read(FILE)).resolves.not.toBeNull();
        await expect(api.read(FILE)).rejects.toMatchObject({
            kind: FailureKind.OtherMember,
        });
    });

    it('sends every change as JSON, the only kind the server accepts', async () => {
        const types: (null | string)[] = [];
        const api = new BookApi(async (_input, init) => {
            types.push(new Headers(init?.headers).get('content-type'));
            return json({ manifestSha: NEXT_SHA });
        });

        await api.structure(
            {
                entry: { kind: EntryKind.Chapter, number: 7 },
                op: StructureOp.Remove,
            },
            { expect: {}, manifestSha: SHA },
        );

        expect(types).toEqual(['application/json']);
    });

    it('changes the structure against the book.yml the page showed, with what it expects there', async () => {
        const { api, sent } = fakeServer(() => json({ manifestSha: NEXT_SHA }));

        expect(
            await api.structure(
                {
                    entry: { kind: EntryKind.Chapter, number: 7 },
                    op: StructureOp.Move,
                    placement: {
                        position: PlacementPosition.Before,
                        target: { kind: EntryKind.Chapter, number: 6 },
                    },
                },
                { expect: { title: 'برداشت محصول' }, manifestSha: SHA },
            ),
        ).toEqual({
            file: null,
            kind: StructureOutcomeKind.Saved,
            manifestSha: NEXT_SHA,
            text: null,
        });
        expect(sent).toEqual([
            {
                body: {
                    entry: { kind: EntryKind.Chapter, number: 7 },
                    expect: { title: 'برداشت محصول' },
                    manifestSha: SHA,
                    op: StructureOp.Move,
                    placement: {
                        position: PlacementPosition.Before,
                        target: { kind: EntryKind.Chapter, number: 6 },
                    },
                },
                method: 'POST',
                url: '/api/book/structure',
            },
        ]);
    });

    it('adds at the end of the book with an empty expectation', async () => {
        const { api, sent } = fakeServer(() => json({ manifestSha: NEXT_SHA }));

        await api.structure(
            {
                entry: { kind: EntryKind.Part, title: 'بخش تازه' },
                op: StructureOp.Insert,
                placement: { position: PlacementPosition.End },
            },
            { expect: {}, manifestSha: SHA },
        );

        expect(sent[0]?.body).toMatchObject({ expect: {}, manifestSha: SHA });
    });

    it('starts writing a planned chapter and returns its new file', async () => {
        const { api, sent } = fakeServer(() =>
            json({ file: 'content/book/harvest.md', manifestSha: NEXT_SHA }),
        );

        expect(
            await api.startWriting(
                { kind: EntryKind.Chapter, number: 7 },
                { expect: { title: 'برداشت محصول' }, manifestSha: SHA },
            ),
        ).toEqual({
            file: 'content/book/harvest.md',
            kind: StructureOutcomeKind.Saved,
            manifestSha: NEXT_SHA,
            text: null,
        });
        expect(sent).toEqual([
            {
                body: {
                    entry: { kind: EntryKind.Chapter, number: 7 },
                    expect: { title: 'برداشت محصول' },
                    manifestSha: SHA,
                },
                method: 'POST',
                url: '/api/book/chapters/start',
            },
        ]);
    });

    it('explains refused and conflicting structure changes in the server words', async () => {
        const responses = [
            json({ error: 'There is no chapter 99.' }, 400),
            json(
                {
                    current: { manifestSha: NEXT_SHA },
                    error: 'Chapter 99 is no longer what the page showed.',
                },
                409,
            ),
        ];
        const { api } = fakeServer(() => responses.shift() ?? json({}, 500));
        const remove = {
            entry: { kind: EntryKind.Chapter, number: 99 },
            op: StructureOp.Remove,
        } as const;
        const guard = { expect: { title: 'گمشده' }, manifestSha: SHA };

        expect(await api.structure(remove, guard)).toEqual({
            error: 'There is no chapter 99.',
            kind: StructureOutcomeKind.Refused,
        });
        expect(await api.structure(remove, guard)).toEqual({
            error: 'Chapter 99 is no longer what the page showed.',
            kind: StructureOutcomeKind.Conflict,
        });
    });

    it('turns other failures into errors with the server message', async () => {
        const { api } = fakeServer(() =>
            json({ error: 'The book is locked.' }, 404),
        );

        await expect(api.files()).rejects.toThrow(
            'HTTP 404: The book is locked.',
        );
    });

    it.each([
        [
            json({ error: 'Sign in to read the book.' }, 401),
            FailureKind.SignedOut,
        ],
        [json({ error: 'Not from here.' }, 403), FailureKind.Refused],
        [json({ error: 'text: Too big' }, 413), FailureKind.TooLong],
        [json({ error: 'locked' }, 404), FailureKind.Refused],
        [json({ error: 'disk full' }, 500), FailureKind.Broken],
        [new Response('oops', { status: 502 }), FailureKind.Broken],
    ])('says what kind of failure a %o is', async (response, kind) => {
        const { api } = fakeServer(() => response);

        await expect(api.files()).rejects.toMatchObject({ kind });
    });

    it('tells an unreachable server from a cancelled request', async () => {
        const unreachable = new BookApi(() =>
            Promise.reject(new TypeError('Failed to fetch')),
        );
        const cancelled = new BookApi(() =>
            Promise.reject(new DOMException('cancelled', 'AbortError')),
        );

        await expect(unreachable.files()).rejects.toMatchObject({
            kind: FailureKind.Offline,
            message: 'Failed to fetch',
        });
        await expect(cancelled.files()).rejects.toMatchObject({
            name: 'AbortError',
        });
    });
});
