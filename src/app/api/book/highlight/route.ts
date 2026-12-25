import { z } from 'zod';

import { errorResponse, leftResponse } from '~/app/api/book/http';
import { PerBookRoot } from '~/app/api/book/PerBookRoot';
import { memberOnly } from '~/app/api/memberOnly';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { LONGEST_QUERY } from '~/lib/book/search/searchQuery';
import {
    HighlightService,
    TooManyMatchesError,
} from '~/server/book/HighlightService';
import { describeError } from '~/server/describeError';

export const dynamic = 'force-dynamic';

const NO_STORE = 'no-store';
const TOO_MANY_MATCHES = 422;

const requestSchema = z.object({
    mode: z.enum(MatchMode).default(MatchMode.Substring),
    q: z.string().trim().min(1).max(LONGEST_QUERY),
    version: z.string().regex(/^[\da-f]{64}$/u),
});

const services = new PerBookRoot(() => HighlightService.open());

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    const parsed = requestSchema.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) {
        return errorResponse(
            400,
            `Expected q (1–${LONGEST_QUERY} characters), an optional mode and a 64-character version.`,
        );
    }
    const { mode, q: query, version } = parsed.data;
    try {
        const service = await services.get();
        const result = await service.highlight(
            { mode, query, version },
            request.signal,
        );
        if (!result) {
            return errorResponse(
                409,
                'Nothing to highlight: the query is empty or this version is no longer available.',
                { cacheControl: NO_STORE },
            );
        }
        return Response.json(result, {
            headers: { 'Cache-Control': NO_STORE },
        });
    } catch (error) {
        if (request.signal.aborted) return leftResponse();
        if (error instanceof TooManyMatchesError) {
            return errorResponse(TOO_MANY_MATCHES, error.message, {
                cacheControl: NO_STORE,
            });
        }
        console.error(
            `The book could not be highlighted: ${describeError(error)}`,
        );
        return errorResponse(500, 'The book could not be highlighted.', {
            cacheControl: NO_STORE,
        });
    }
}
