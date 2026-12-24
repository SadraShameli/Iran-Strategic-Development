import 'server-only';

import { errorResponse } from '~/app/api/book/http';
import { ResearchLibrary } from '~/server/book/ResearchLibrary';
import { describeError } from '~/server/describeError';

const NO_STORE = 'no-store';
const CLIENT_CLOSED_REQUEST = 499;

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

export function unexpected(error: unknown): Response {
    if (error instanceof Error && error.name === 'AbortError') {
        return new Response(null, { status: CLIENT_CLOSED_REQUEST });
    }
    console.error(
        `The research archive could not be read: ${describeError(error)}`,
    );
    return errorResponse(500, 'The research archive could not be read.', {
        cacheControl: NO_STORE,
    });
}
