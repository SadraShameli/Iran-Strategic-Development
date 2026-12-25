import 'server-only';

import { errorResponse, leftResponse } from '~/app/api/book/http';
import { ResearchLibrary } from '~/server/book/ResearchLibrary';
import { describeError } from '~/server/describeError';

const NO_STORE = 'no-store';

export const researchLibrary = new ResearchLibrary();

export function badRequest(message: string): Response {
    return errorResponse(400, message, { cacheControl: NO_STORE });
}

export function json(body: unknown): Response {
    return Response.json(body, { headers: { 'Cache-Control': NO_STORE } });
}

export function notFound(message: string): Response {
    return errorResponse(404, message, { cacheControl: NO_STORE });
}

export function notImported(): Response {
    return notFound('The research archive is not imported yet.');
}

export function unexpected(error: unknown, request: Request): Response {
    if (request.signal.aborted) return leftResponse();
    console.error(
        `The research archive could not be read: ${describeError(error)}`,
    );
    return errorResponse(500, 'The research archive could not be read.', {
        cacheControl: NO_STORE,
    });
}
