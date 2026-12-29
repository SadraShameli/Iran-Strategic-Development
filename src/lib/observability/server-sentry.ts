import {
    captureException,
    captureRequestError,
    getIsolationScope,
    httpIntegration,
    init,
    rewriteFramesIntegration,
    Scope,
    serveTunnelIntegration,
    startNewTrace,
    withIsolationScope,
    withScope,
} from '@sentry/nextjs';
import type { Instrumentation } from 'next';

import { CHOICES } from './choices.ts';
import { tellOnce } from './repeats.ts';
import { reportOptions, TUNNEL, withAbsoluteFilename } from './scrub.ts';

export const reportRequestError: Instrumentation.onRequestError = (
    error,
    request,
    context,
) => {
    const door = context.routePath;
    const number =
        error instanceof Error && 'digest' in error ? String(error.digest) : '';
    tellOnce(number === '' ? error : number, `${door} ${number}`, (times) => {
        withScope((scope) => {
            scope.setTags({ door, times, ...(number && { request: number }) });
            captureRequestError(error, request, context);
        });
    });
};

export function nameVisitor(id: string): void {
    const scope = getIsolationScope();
    const { sdkProcessingMetadata } = scope.getScopeData();
    if (sdkProcessingMetadata.normalizedRequest) {
        scope.setUser({ id });
    }
}

export function forNobody<Result>(work: () => Result): Result {
    return withIsolationScope(new Scope(), () => startNewTrace(work));
}

export function reportCaught(error: unknown, tag: string): void {
    tellOnce(error, tag, (times) => {
        captureException(error, { tags: { tag, times } });
    });
}

export function startServerReports(
    dsn: string,
    addressOf: (headers: Headers) => null | string,
): void {
    init(
        reportOptions({
            ...CHOICES,
            addressOf,
            dsn,
            integrations: [
                httpIntegration({
                    disableIncomingRequestSpans: true,
                    sessions: false,
                }),
                serveTunnelIntegration({ ...TUNNEL, intercept: false }),
                rewriteFramesIntegration({ iteratee: withAbsoluteFilename }),
            ],
            program: 'web',
        }),
    );
}
