import { type FindingDetail, Severity } from '~/lib/book/checks/Check';
import type { ChangeSummary } from '~/lib/book/editing/diffRows';
import type {
    EntryRef,
    ManifestGuard,
    StructureOperation,
    TextChange,
} from '~/lib/book/editing/structureEdits';
import type { NewBook } from '~/lib/book/newBook';
import { RevisionKind } from '~/lib/book/revisionKind';
import type { BuildInfo, Diagnostic } from '~/lib/book/snapshot';
import { BuildState, MEMBER_HEADER } from '~/lib/book/snapshot';
import {
    type Guard,
    isCount,
    isFlag,
    isNumber,
    isPosition,
    isText,
    listOf,
    oneOf,
    optional,
    orNull,
    recordOf,
    shape,
} from '~/lib/guards';
import { EarlyAnswer } from '~/lib/request/EarlyAnswer';
import {
    FailureKind,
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

type ListedFiles = Partial<BookFiles> & Pick<BookFiles, 'files'>;

interface ListedVersion extends Omit<FileVersion, 'change'> {
    readonly change?: ChangeSummary | null;
}

interface ListedVersions {
    readonly hasOlder?: boolean;
    readonly versions: readonly ListedVersion[];
}

interface Refusal {
    readonly detail?: FindingDetail;
    readonly error: string;
}

interface StructureAnswer {
    readonly file?: string;
    readonly manifestSha: string;
    readonly text?: null | TextChange;
}

const API = '/api/book';
const CONFLICT = 409;
const NOT_FOUND = 404;
const NOT_MODIFIED = 304;
const REFUSED = 400;
const SAVE_TIMEOUT_MS = 60_000;
const LINE_BREAK = /\r\n?/gu;

const isStoredFile = shape<StoredFile>({ sha256: isText, text: isText });
const isConflict = shape<{ readonly current: null | StoredFile }>({
    current: orNull(isStoredFile),
});
const isSaved = shape<Pick<StoredFile, 'sha256'>>({ sha256: isText });
const isFindingDetail = shape<FindingDetail>({
    values: recordOf(isFindingValue),
    variant: isText,
});
const isFailure = shape<Pick<Refusal, 'error'>>({ error: isText });
const isRefusal = shape<Refusal>({
    detail: optional(isFindingDetail),
    error: isText,
});
const isListedFiles = shape<ListedFiles>({
    files: listOf(isText),
    looseNotes: optional(recordOf(isText)),
    removed: optional(listOf(isText)),
    titles: optional(recordOf(isText)),
});
const isProblem = shape<CheckProblem>({
    code: isText,
    detail: optional(isFindingDetail),
    file: isText,
    line: optional(isPosition),
    message: isText,
    severity: oneOf(Severity),
});
const isProblems = shape<{ readonly problems: CheckProblem[] }>({
    problems: listOf(isProblem),
});
const isChangeSummary = shape<ChangeSummary>({
    added: isNumber,
    excerpt: isText,
    removed: isNumber,
});
const isListedVersion = shape<ListedVersion>({
    author: isText,
    change: optional(orNull(isChangeSummary)),
    date: isText,
    kind: oneOf(RevisionKind),
    revision: isText,
});
const isListedVersions = shape<ListedVersions>({
    hasOlder: optional(isFlag),
    versions: listOf(isListedVersion),
});
const isVersionTexts = shape<VersionTexts>({
    after: orNull(isText),
    before: orNull(isText),
});
const isDiagnostic = shape<Diagnostic>({
    column: optional(isPosition),
    detail: optional(isFindingDetail),
    file: optional(isText),
    line: optional(isPosition),
    message: isText,
    severity: oneOf(Severity),
});
const isBuildAnswer = shape<{ readonly build: BuildInfo }>({
    build: shape<BuildInfo>({
        diagnostics: listOf(isDiagnostic),
        durationMs: isCount,
        finishedAt: isText,
        sourceSha: optional(isText),
        state: oneOf(BuildState),
    }),
});
const isTextChange = shape<TextChange>({
    after: isText,
    before: isText,
    file: isText,
});
const isStructureAnswer = shape<StructureAnswer>({
    file: optional(isText),
    manifestSha: isText,
    text: optional(orNull(isTextChange)),
});

export class BookApi {
    readonly #fetch: Fetcher;
    readonly #texts = new EarlyAnswer((file) => this.#read(file, null));
    readonly #writeHeaders: Readonly<Record<string, string>>;

    constructor(fetcher?: Fetcher, memberId: null | string = null) {
        this.#fetch = async (input, init) => {
            const response = await reach(input, init, fetcher);
            const answered = response.headers.get(MEMBER_HEADER);
            if (memberId === null || (answered ?? memberId) === memberId) {
                return response;
            }
            throw new RequestError('another login', FailureKind.OtherMember);
        };
        this.#writeHeaders = {
            'Content-Type': 'application/json',
            ...(memberId !== null && { [MEMBER_HEADER]: memberId }),
        };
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
            const { detail, error } = answerIn(
                isRefusal,
                response,
                await bodyOf(response),
            );
            return {
                ...(detail && { detail }),
                error,
                kind:
                    response.status === CONFLICT
                        ? StructureOutcomeKind.Conflict
                        : StructureOutcomeKind.Refused,
            };
        }
        const {
            file = null,
            manifestSha,
            text = null,
        } = await answerOf(isStructureAnswer, response);
        return { file, kind: StructureOutcomeKind.Saved, manifestSha, text };
    }

    async #saved(response: Response): Promise<SaveOutcome> {
        if (response.status === CONFLICT) {
            const { current } = answerIn(
                isConflict,
                response,
                await bodyOf(response),
            );
            return {
                current: current && openedFile(current),
                kind: SaveOutcomeKind.Conflict,
            };
        }
        const { sha256 } = await answerOf(isSaved, response);
        return { kind: SaveOutcomeKind.Saved, sha256 };
    }

    async #read(
        file: string,
        known: null | StoredFile,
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
        return openedFile(await answerOf(isStoredFile, response));
    }

    #send(
        path: string,
        method: string,
        body?: object,
        signal?: AbortSignal,
    ): Promise<Response> {
        if (body !== undefined) this.#texts.forget();
        return this.#fetch(
            `${API}/${path}`,
            body === undefined
                ? { cache: 'no-store', method }
                : {
                      body: JSON.stringify(body),
                      cache: 'no-store',
                      headers: this.#writeHeaders,
                      method,
                      ...(signal && { signal }),
                  },
        );
    }

    async build(): Promise<BuildInfo> {
        const response = await this.#send('build', 'POST', {});
        const { build } = await answerOf(isBuildAnswer, response);
        return build;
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
        const { problems } = await answerOf(isProblems, response);
        return problems;
    }

    async diff(file: string, from: string, to?: string): Promise<VersionTexts> {
        const query = new URLSearchParams({ file, from });
        if (to !== undefined) query.set('to', to);
        const response = await this.#send(`diff?${query.toString()}`, 'GET');
        const { after, before } = await answerOf(isVersionTexts, response);
        return { after, before };
    }

    async files(): Promise<BookFiles> {
        const response = await this.#send('content', 'GET');
        const {
            files,
            looseNotes = {},
            removed = [],
            titles = {},
        } = await answerOf(isListedFiles, response);
        return { files, looseNotes, removed, titles };
    }

    async history(file: string, before?: string): Promise<HistoryPage> {
        const query = new URLSearchParams({ file });
        if (before !== undefined) query.set('before', before);
        const response = await this.#send(`history?${query.toString()}`, 'GET');
        const { hasOlder = false, versions } = await answerOf(
            isListedVersions,
            response,
        );
        return {
            hasOlder,
            versions: versions.map((version) => ({
                ...version,
                change: version.change ?? null,
            })),
        };
    }

    prepare(file: string): void {
        this.#texts.prepare(file);
    }

    async read(
        file: string,
        known: null | StoredFile = null,
    ): Promise<null | StoredFile> {
        return known === null
            ? this.#texts.read(file)
            : this.#read(file, known);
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
    isAnswer: Guard<T>,
    { status }: Response,
    body: unknown,
): T {
    if (isAnswer(body)) return body;
    throw RequestError.answered(status, 'unexpected answer');
}

async function answerOf<T>(isAnswer: Guard<T>, response: Response): Promise<T> {
    return answerIn(isAnswer, response, await expectOk(response));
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
    throw RequestError.answered(
        response.status,
        isFailure(body) ? body.error : undefined,
    );
}

function isFindingValue(value: unknown): value is number | string {
    return isNumber(value) || isText(value);
}

function openedFile({ sha256, text }: StoredFile): StoredFile {
    return { sha256, text: text.replaceAll(LINE_BREAK, '\n') };
}
