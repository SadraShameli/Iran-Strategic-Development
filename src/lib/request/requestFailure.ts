import type { MessageKey, Translator } from '~/lib/i18n/Translator';

export enum FailureKind {
    Broken = 'broken',
    Offline = 'offline',
    OtherMember = 'other-member',
    Refused = 'refused',
    SignedOut = 'signed-out',
    TooLong = 'too-long',
}

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export interface RequestFailure {
    readonly detail: string;
    readonly kind: FailureKind;
}

const FAILURE_TEXT = {
    [FailureKind.Broken]: 'broken',
    [FailureKind.Offline]: 'offline',
    [FailureKind.OtherMember]: 'otherMember',
    [FailureKind.Refused]: 'refused',
    [FailureKind.SignedOut]: 'signedOut',
    [FailureKind.TooLong]: 'tooLong',
} as const satisfies Record<FailureKind, MessageKey<'common.failure'>>;

const ANSWER_BEGINS_WITHIN_MS = 5000;
const EXPLAINED: ReadonlySet<FailureKind> = new Set([
    FailureKind.Offline,
    FailureKind.OtherMember,
    FailureKind.SignedOut,
]);
const FIRST_REFUSAL = 400;
const FIRST_SERVER_ERROR = 500;
const KIND_BY_STATUS: ReadonlyMap<number, FailureKind> = new Map([
    [401, FailureKind.SignedOut],
    [408, FailureKind.Broken],
    [413, FailureKind.TooLong],
    [429, FailureKind.Broken],
]);

export class RequestError extends Error {
    static answered(status: number, reason = ''): RequestError {
        const answer = `HTTP ${String(status)}`;
        return new RequestError(
            reason === '' ? answer : `${answer}: ${reason}`,
            kindOf(status),
        );
    }

    constructor(
        message: string,
        readonly kind: FailureKind,
    ) {
        super(message);
        this.name = 'RequestError';
    }
}

export async function arrived<T>(answer: Promise<T>): Promise<T> {
    try {
        return await answer;
    } catch (error) {
        throw isUnreachable(error)
            ? new RequestError(error.message, FailureKind.Offline)
            : error;
    }
}

export function failureOf(error: unknown): RequestFailure {
    return {
        detail: error instanceof Error ? error.message : String(error),
        kind: error instanceof RequestError ? error.kind : FailureKind.Broken,
    };
}

export function failureText(
    { kind }: Pick<RequestFailure, 'kind'>,
    t: Translator<'common.failure'>,
): string {
    return t(FAILURE_TEXT[kind]);
}

export function hasDetails({ kind }: Pick<RequestFailure, 'kind'>): boolean {
    return !EXPLAINED.has(kind);
}

export function reach(
    input: string,
    init?: RequestInit,
    fetcher: Fetcher = fetch,
): Promise<Response> {
    return arrived(fetcher(input, init));
}

export async function reachSoon(
    input: string,
    init: RequestInit,
    request = new AbortController(),
    fetcher?: Fetcher,
): Promise<Response> {
    const silence = setTimeout(() => {
        request.abort(new DOMException('no answer', 'TimeoutError'));
    }, ANSWER_BEGINS_WITHIN_MS);
    try {
        return await reach(input, { ...init, signal: request.signal }, fetcher);
    } finally {
        clearTimeout(silence);
    }
}

function isUnreachable(error: unknown): error is Error {
    return (
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === 'TimeoutError')
    );
}

function kindOf(status: number): FailureKind {
    const known = KIND_BY_STATUS.get(status);
    if (known !== undefined) return known;
    return status >= FIRST_REFUSAL && status < FIRST_SERVER_ERROR
        ? FailureKind.Refused
        : FailureKind.Broken;
}
