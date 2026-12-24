import type { MessageKey, Translator } from '~/lib/i18n/Translator';

export enum FailureKind {
    Forbidden = 'forbidden',
    NoDetail = 'no-detail',
    Reported = 'reported',
    SignedOut = 'signed-out',
    Unreachable = 'unreachable',
}

export interface RequestFailure {
    readonly kind: FailureKind;
    readonly reason: string;
}

const FAILURE_TEXT = {
    [FailureKind.Forbidden]: 'failure.forbidden',
    [FailureKind.NoDetail]: 'failure.noDetail',
    [FailureKind.Reported]: 'failure.reported',
    [FailureKind.SignedOut]: 'failure.signedOut',
    [FailureKind.Unreachable]: 'failure.unreachable',
} as const satisfies Record<FailureKind, MessageKey<'editor'>>;

export class BookApiError extends Error {
    readonly kind: FailureKind;
    readonly status: null | number;

    constructor(
        message: string,
        status: null | number,
        kind: FailureKind = FailureKind.Reported,
    ) {
        super(message);
        this.name = 'BookApiError';
        this.kind = kind;
        this.status = status;
    }
}

export function failureOf(error: unknown): RequestFailure {
    return {
        kind: error instanceof BookApiError ? error.kind : FailureKind.Reported,
        reason: error instanceof Error ? error.message : String(error),
    };
}

export function failureText(
    failure: RequestFailure,
    t: Translator<'editor'>,
): string {
    return t(FAILURE_TEXT[failure.kind], { reason: failure.reason });
}
