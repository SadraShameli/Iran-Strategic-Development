import 'server-only';

import {
    errorResponse,
    isEtagMatch,
    KEPT_BUT_RECHECKED,
    leftResponse,
} from '~/app/api/book/http';
import { sha256Of } from '~/server/book/atomicFiles';
import { ResearchLibrary } from '~/server/book/ResearchLibrary';
import { captureError, FaultPlace } from '~/server/captureError';

export const researchLibrary = new ResearchLibrary();

export function badRequest(message: string): Response {
    return errorResponse(400, message);
}

export function json(request: Request, value: unknown): Response {
    const body = JSON.stringify(value);
    const headers = {
        'Cache-Control': KEPT_BUT_RECHECKED,
        ETag: `"${sha256Of(body)}"`,
    };
    return isEtagMatch(request, headers.ETag)
        ? new Response(null, { headers, status: 304 })
        : new Response(body, {
              headers: {
                  ...headers,
                  'Content-Type': 'application/json; charset=utf-8',
              },
          });
}

export function notFound(message: string): Response {
    return errorResponse(404, message);
}

export function notImported(): Response {
    return notFound('The research archive is not imported yet.');
}

export function unexpected(error: unknown, request: Request): Response {
    if (request.signal.aborted) return leftResponse();
    captureError(
        error,
        FaultPlace.Research,
        'The research archive could not be read',
    );
    return errorResponse(500, 'The research archive could not be read.');
}
