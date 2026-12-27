import type { z } from 'zod';

import 'server-only';

import { errorResponse } from '~/app/api/book/http';
import { isOwnSite } from '~/lib/book/localAccess';
import { isFromOwnPages } from '~/server/access/ownOrigin';
import { buildInBackground } from '~/server/book/bookBuilds';
import { type EditOutcome, EditStatus } from '~/server/book/BookEditor';
import { ContentPathError } from '~/server/book/ContentStore';
import { captureError, FaultPlace } from '~/server/captureError';

const JSON_MEDIA_TYPE = 'application/json';
const BAD_REQUEST = 400;
const FORBIDDEN = 403;
const TOO_LARGE = 413;
const UNSUPPORTED_MEDIA_TYPE = 415;

export function crossSiteRefusal(request: Request): null | Response {
    const { headers } = request;
    if (mediaTypeOf(headers.get('content-type')) !== JSON_MEDIA_TYPE) {
        return errorResponse(
            UNSUPPORTED_MEDIA_TYPE,
            'Send the request as JSON, with Content-Type: application/json.',
        );
    }
    const origin = headers.get('origin');
    const isOtherSite =
        !isOwnSite(headers.get('sec-fetch-site')) ||
        (origin !== null && !isFromOwnPages(request, origin));
    return isOtherSite
        ? errorResponse(
              FORBIDDEN,
              'Only the dashboard itself can change the book.',
          )
        : null;
}

export function editedResponse(outcome: EditOutcome): Response {
    switch (outcome.status) {
        case EditStatus.Conflict: {
            return json(
                {
                    current: { manifestSha: outcome.manifestSha },
                    detail: outcome.detail,
                    error: outcome.error,
                },
                409,
            );
        }
        case EditStatus.Invalid: {
            return json({ detail: outcome.detail, error: outcome.error }, 400);
        }
        case EditStatus.Saved: {
            buildInBackground();
            return json({
                ...(outcome.file !== undefined && { file: outcome.file }),
                manifestSha: outcome.manifestSha,
                ...(outcome.text !== undefined && { text: outcome.text }),
            });
        }
    }
}

export function failure(error: unknown): Response {
    if (error instanceof ContentPathError) {
        return errorResponse(400, error.message);
    }
    captureError(error, FaultPlace.Book, 'A request for the book failed');
    return errorResponse(
        500,
        'The server could not do this. The reason is in its log.',
    );
}

export function json(body: unknown, status = 200): Response {
    return Response.json(body, {
        headers: { 'Cache-Control': 'no-store' },
        status,
    });
}

export async function jsonBody<T>(
    request: Request,
    schema: z.ZodType<T>,
): Promise<Response | { readonly value: T }> {
    const refusal = crossSiteRefusal(request);
    if (refusal) return refusal;
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return errorResponse(400, 'The request body must be JSON.');
    }
    return validated(schema, body);
}

export function queryOf<T>(
    request: Request,
    schema: z.ZodType<T>,
): Response | { readonly value: T } {
    return validated(
        schema,
        Object.fromEntries(new URL(request.url).searchParams),
    );
}

function mediaTypeOf(header: null | string): null | string {
    return header === null
        ? null
        : (header.split(';', 1)[0] ?? '').trim().toLowerCase();
}

function validated<T>(
    schema: z.ZodType<T>,
    input: unknown,
): Response | { readonly value: T } {
    const parsed = schema.safeParse(input);
    if (parsed.success) return { value: parsed.data };
    const message = parsed.error.issues
        .map((issue) =>
            issue.path.length === 0
                ? issue.message
                : `${issue.path.map(String).join('.')}: ${issue.message}`,
        )
        .join('; ');
    const isTooLong = parsed.error.issues.some(
        ({ code }) => code === 'too_big',
    );
    return errorResponse(isTooLong ? TOO_LARGE : BAD_REQUEST, message);
}
