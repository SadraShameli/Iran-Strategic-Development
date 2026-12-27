import { z } from 'zod';

import type { ChangeSummary } from '~/lib/book/editing/diffRows';
import type {
    EntryRef,
    ManifestGuard,
    StructureOperation,
    TextChange,
} from '~/lib/book/editing/structureEdits';
import type { NewBook } from '~/lib/book/newBook';

import { type FindingDetail, Severity } from '~/lib/book/checks/Check';
import { RevisionKind } from '~/lib/book/revisionKind';
import {
    bookSnapshotSchema,
    type BuildInfo,
    findingDetailSchema,
} from '~/lib/book/snapshot';
import {
    type Fetcher,
    reach,
    RequestError,
} from '~/lib/request/requestFailure';

export enum SaveOutcomeKind {
    Conflict = 'conflict',
    Saved = 'saved',
}

export enum StructureOutcomeKind {
    Conflict = 'conflict',
    Refused = 'refused',
    Saved = 'saved',
}

export interface BookFiles {
    readonly files: readonly string[];
    readonly looseNotes: Readonly<Record<string, string>>;
    readonly removed: readonly string[];
    readonly titles: Readonly<Record<string, string>>;
}

export interface CheckProblem {
    readonly code: string;
    readonly detail?: FindingDetail;
    readonly file: string;
    readonly line?: number;
    readonly message: string;
    readonly severity: Severity;
}

export interface FileVersion {
    readonly author: string;
    readonly change: ChangeSummary | null;
    readonly date: string;
    readonly kind: RevisionKind;
    readonly revision: string;
}

export interface HistoryPage {
    readonly hasOlder: boolean;
    readonly versions: readonly FileVersion[];
}

export type SaveOutcome =
    | {
          readonly current: null | StoredFile;
          readonly kind: SaveOutcomeKind.Conflict;
      }
    | { readonly kind: SaveOutcomeKind.Saved; readonly sha256: string };

export interface StoredFile {
    readonly sha256: string;
    readonly text: string;
}

export type StructureOutcome =
    | {
          readonly detail?: FindingDetail;
          readonly error: string;
          readonly kind:
              StructureOutcomeKind.Conflict | StructureOutcomeKind.Refused;
      }
    | {
          readonly file: null | string;
          readonly kind: StructureOutcomeKind.Saved;
          readonly manifestSha: string;
          readonly text: null | TextChange;
      };

export interface VersionTexts {
    readonly after: null | string;
    readonly before: null | string;
}

const API = '/api/book';
const CONFLICT = 409;
const NOT_FOUND = 404;
const NOT_MODIFIED = 304;
const REFUSED = 400;
const JSON_HEADERS = { 'Content-Type': 'application/json' };
const SAVE_TIMEOUT_MS = 60_000;
const LINE_BREAK = /\r\n?/gu;

const storedSchema = z.object({
    sha256: z.string(),
    text: z.string().transform(withPlainLineBreaks),
});
const errorSchema = z.object({ error: z.string() });
const refusalSchema = errorSchema.extend({
    detail: findingDetailSchema.optional(),
});
const conflictSchema = z.object({ current: storedSchema.nullable() });
const savedSchema = z.object({ sha256: z.string() });
const filesSchema = z.object({
    files: z.array(z.string()),
    looseNotes: z.record(z.string(), z.string()).default({}),
    removed: z.array(z.string()).default([]),
    titles: z.record(z.string(), z.string()).default({}),
});
const lineSchema = z.number().int().positive();
const problemSchema = z.object({
    code: z.string(),
    detail: findingDetailSchema.optional(),
    file: z.string(),
    line: lineSchema.optional(),
    message: z.string(),
    severity: z.enum(Severity),
});
const problemsSchema = z.object({ problems: z.array(problemSchema) });

const versionSchema = z.object({
    author: z.string(),
    change: z
        .object({
            added: z.number(),
            excerpt: z.string(),
            removed: z.number(),
        })
        .nullable()
        .default(null),
    date: z.string(),
    kind: z.enum(RevisionKind),
    revision: z.string(),
});
const versionsSchema = z.object({
    hasOlder: z.boolean().default(false),
    versions: z.array(versionSchema),
});
const diffSchema = z.object({
    after: z.string().nullable(),
    before: z.string().nullable(),
});
const buildSchema = z.object({ build: bookSnapshotSchema.shape.build });
const editedSchema = z.object({
    file: z.string().optional(),
    manifestSha: z.string(),
    text: z
        .object({
            after: z.string(),
            before: z.string(),
            file: z.string(),
        })
        .nullable()
        .default(null),
});

export class BookApi {
    readonly #fetch: Fetcher;

    constructor(fetcher?: Fetcher) {
        this.#fetch = (input, init) => reach(input, init, fetcher);
    }

    async #edit(
        path: string,
        body: object,
        guard: ManifestGuard,
    ): Promise<StructureOutcome> {
        const { expect, manifestSha } = guard;
        return this.#change(path, { ...body, expect, manifestSha });
    }

    async #change(path: string, body: object): Promise<StructureOutcome> {
        const response = await this.#send(path, 'POST', body);
        if (response.status === CONFLICT || response.status === REFUSED) {
            return {
                ...refusalSchema.parse(await bodyOf(response)),
                kind:
                    response.status === CONFLICT
                        ? StructureOutcomeKind.Conflict
                        : StructureOutcomeKind.Refused,
            };
        }
        const {
            file = null,
            manifestSha,
            text,
        } = editedSchema.parse(await expectOk(response));
        return { file, kind: StructureOutcomeKind.Saved, manifestSha, text };
    }

    async #saved(response: Response): Promise<SaveOutcome> {
        if (response.status === CONFLICT) {
            const { current } = answerIn(
                conflictSchema,
                response,
                await bodyOf(response),
            );
            return { current, kind: SaveOutcomeKind.Conflict };
        }
        const { sha256 } = answerIn(
            savedSchema,
            response,
            await expectOk(response),
        );
        return { kind: SaveOutcomeKind.Saved, sha256 };
    }

    #send(
        path: string,
        method: string,
        body?: object,
        signal?: AbortSignal,
    ): Promise<Response> {
        return this.#fetch(
            `${API}/${path}`,
            body === undefined
                ? { cache: 'no-store', method }
                : {
                      body: JSON.stringify(body),
                      cache: 'no-store',
                      headers: JSON_HEADERS,
                      method,
                      ...(signal && { signal }),
                  },
        );
    }

    async build(): Promise<BuildInfo> {
        const response = await this.#send('build', 'POST', {});
        return buildSchema.parse(await expectOk(response)).build;
    }

    async check(
        file: string,
        text: string,
        signal?: AbortSignal,
    ): Promise<CheckProblem[]> {
        const response = await this.#send(
            'check',
            'POST',
            { file, text },
            signal,
        );
        return problemsSchema.parse(await expectOk(response)).problems;
    }

    async diff(file: string, from: string, to?: string): Promise<VersionTexts> {
        const query = new URLSearchParams({ file, from });
        if (to !== undefined) query.set('to', to);
        const response = await this.#send(`diff?${query.toString()}`, 'GET');
        const { after, before } = diffSchema.parse(await expectOk(response));
        return { after, before };
    }

    async files(): Promise<BookFiles> {
        const response = await this.#send('content', 'GET');
        return filesSchema.parse(await expectOk(response));
    }

    async history(file: string, before?: string): Promise<HistoryPage> {
        const query = new URLSearchParams({ file });
        if (before !== undefined) query.set('before', before);
        const response = await this.#send(`history?${query.toString()}`, 'GET');
        return versionsSchema.parse(await expectOk(response));
    }

    async read(
        file: string,
        known: null | StoredFile = null,
    ): Promise<null | StoredFile> {
        const query = new URLSearchParams({ file });
        const response = await this.#fetch(
            `${API}/content?${query.toString()}`,
            {
                cache: 'no-store',
                headers:
                    known === null
                        ? {}
                        : { 'If-None-Match': `"${known.sha256}"` },
            },
        );
        if (response.status === NOT_MODIFIED) return known;
        if (response.status === NOT_FOUND) return null;
        const { sha256, text } = storedSchema.parse(await expectOk(response));
        return { sha256, text };
    }

    async restore(
        file: string,
        revision: string,
        sha256: null | string,
    ): Promise<SaveOutcome> {
        return this.#saved(
            await this.#send('restore', 'POST', { file, revision, sha256 }),
        );
    }

    async save(
        file: string,
        text: string,
        sha256: null | string,
    ): Promise<SaveOutcome> {
        return this.#saved(
            await this.#send(
                'content',
                'PUT',
                { file, sha256, text },
                AbortSignal.timeout(SAVE_TIMEOUT_MS),
            ),
        );
    }

    startBook(book: NewBook): Promise<StructureOutcome> {
        return this.#change('start', book);
    }

    startWriting(
        entry: EntryRef,
        guard: ManifestGuard,
        title?: string,
    ): Promise<StructureOutcome> {
        return this.#edit(
            'chapters/start',
            { entry, ...(title !== undefined && { title }) },
            guard,
        );
    }

    structure(
        operation: StructureOperation,
        guard: ManifestGuard,
    ): Promise<StructureOutcome> {
        return this.#edit('structure', operation, guard);
    }
}

function answerIn<T>(
    schema: z.ZodType<T>,
    response: Response,
    body: unknown,
): T {
    const answer = schema.safeParse(body);
    if (answer.success) return answer.data;
    throw RequestError.answered(response.status, 'unexpected answer');
}

async function bodyOf(response: Response): Promise<unknown> {
    try {
        return (await response.json()) as unknown;
    } catch {
        return null;
    }
}

async function expectOk(response: Response): Promise<unknown> {
    const body = await bodyOf(response);
    if (response.ok) return body;
    const parsed = errorSchema.safeParse(body);
    throw RequestError.answered(
        response.status,
        parsed.success ? parsed.data.error : undefined,
    );
}

function withPlainLineBreaks(text: string): string {
    return text.replaceAll(LINE_BREAK, '\n');
}
