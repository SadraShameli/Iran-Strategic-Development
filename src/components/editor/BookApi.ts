import { z } from 'zod';

import type {
    EntryRef,
    Expectation,
    StructureOperation,
} from '~/lib/book/editing/structureEdits';

import { BookApiError, FailureKind } from '~/components/editor/requestFailure';
import { type FindingDetail, Severity } from '~/lib/book/checks/Check';
import {
    bookSnapshotSchema,
    type BuildInfo,
    findingDetailSchema,
} from '~/lib/book/snapshot';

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
    readonly removed: readonly string[];
}

export interface CheckProblem {
    readonly code: string;
    readonly detail?: FindingDetail;
    readonly file: string;
    readonly line?: number;
    readonly message: string;
    readonly severity: Severity;
}

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export interface FileVersion {
    readonly author: string;
    readonly date: string;
    readonly kind: VersionKind;
    readonly revision: string;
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

export interface StructureGuard {
    readonly expect?: Expectation;
    readonly manifestSha: string;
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
      };

export interface VersionTexts {
    readonly after: null | string;
    readonly before: null | string;
}

const API = '/api/book';
const CONFLICT = 409;
const NOT_FOUND = 404;
const REFUSED = 400;
const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const SERVER_ERROR = 500;
const KIND_BY_STATUS: ReadonlyMap<number, FailureKind> = new Map([
    [FORBIDDEN, FailureKind.Forbidden],
    [UNAUTHORIZED, FailureKind.SignedOut],
]);
const JSON_HEADERS = { 'Content-Type': 'application/json' };
const SAVE_TIMEOUT_MS = 60_000;

const storedSchema = z.object({ sha256: z.string(), text: z.string() });
const errorSchema = z.object({ error: z.string() });
const refusalSchema = errorSchema.extend({
    detail: findingDetailSchema.optional(),
});
const conflictSchema = z.object({ current: storedSchema.nullable() });
const savedSchema = z.object({ sha256: z.string() });
const filesSchema = z.object({
    files: z.array(z.string()),
    removed: z.array(z.string()).default([]),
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
export enum VersionKind {
    Created = 'created',
    Imported = 'imported',
    Removed = 'removed',
    Restored = 'restored',
    Saved = 'saved',
}

const versionSchema = z.object({
    author: z.string(),
    date: z.string(),
    kind: z.enum(VersionKind),
    revision: z.string(),
});
const versionsSchema = z.object({ versions: z.array(versionSchema) });
const diffSchema = z.object({
    after: z.string().nullable(),
    before: z.string().nullable(),
});
const buildSchema = z.object({ build: bookSnapshotSchema.shape.build });
const editedSchema = z.object({
    file: z.string().optional(),
    manifestSha: z.string(),
});

export class BookApi {
    readonly #fetch: Fetcher;

    constructor(fetcher: Fetcher = (input, init) => fetch(input, init)) {
        this.#fetch = async (input, init) => {
            try {
                return await fetcher(input, init);
            } catch (error) {
                throw isUnreachable(error)
                    ? new BookApiError(
                          error.message,
                          null,
                          FailureKind.Unreachable,
                      )
                    : error;
            }
        };
    }

    async #edit(
        path: string,
        body: object,
        guard: StructureGuard,
    ): Promise<StructureOutcome> {
        const response = await this.#send(path, 'POST', {
            ...body,
            expect: guard.expect ?? {},
            manifestSha: guard.manifestSha,
        });
        if (response.status === CONFLICT || response.status === REFUSED) {
            return {
                ...refusalSchema.parse(await bodyOf(response)),
                kind:
                    response.status === CONFLICT
                        ? StructureOutcomeKind.Conflict
                        : StructureOutcomeKind.Refused,
            };
        }
        const { file = null, manifestSha } = editedSchema.parse(
            await expectOk(response),
        );
        return { file, kind: StructureOutcomeKind.Saved, manifestSha };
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
        const response = await this.#fetch(`${API}/check`, {
            body: JSON.stringify({ file, text }),
            cache: 'no-store',
            headers: JSON_HEADERS,
            method: 'POST',
            ...(signal && { signal }),
        });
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

    async history(file: string): Promise<FileVersion[]> {
        const query = new URLSearchParams({ file });
        const response = await this.#send(`history?${query.toString()}`, 'GET');
        return versionsSchema.parse(await expectOk(response)).versions;
    }

    async read(file: string): Promise<null | StoredFile> {
        const query = new URLSearchParams({ file });
        const response = await this.#send(`content?${query.toString()}`, 'GET');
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

    startWriting(
        entry: EntryRef,
        guard: StructureGuard,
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
        guard: StructureGuard,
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
    throw new BookApiError(
        `HTTP ${String(response.status)}`,
        response.status,
        FailureKind.NoDetail,
    );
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
    const { status } = response;
    throw parsed.success && status < SERVER_ERROR
        ? new BookApiError(
              parsed.data.error,
              status,
              KIND_BY_STATUS.get(status) ?? FailureKind.Reported,
          )
        : new BookApiError(
              `HTTP ${String(status)}`,
              status,
              KIND_BY_STATUS.get(status) ?? FailureKind.NoDetail,
          );
}

function isUnreachable(error: unknown): error is Error {
    return (
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === 'TimeoutError')
    );
}
