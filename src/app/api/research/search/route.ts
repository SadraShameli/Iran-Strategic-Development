import { z } from 'zod';

import { memberOnly } from '~/app/api/memberOnly';
import {
    badRequest,
    json,
    notImported,
    researchLibrary,
    unexpected,
} from '~/app/api/research/library';
import { isResearchId } from '~/lib/book/research/researchDocument';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { LONGEST_QUERY } from '~/lib/book/search/searchQuery';

export const dynamic = 'force-dynamic';

const DEFAULT_LIMIT = 3;
const MAX_LIMIT = 200;
const MAX_LIMIT_FOR_ALL = 10;

const requestSchema = z.object({
    after: z.coerce.number().int().min(0).optional(),
    id: z.string().refine(isResearchId).optional(),
    limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
    mode: z.enum(MatchMode).default(MatchMode.Substring),
    q: z.string().trim().min(1).max(LONGEST_QUERY),
});

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    const parsed = requestSchema.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) {
        return badRequest(
            `Expected q (1–${LONGEST_QUERY} characters), an optional mode, a limit of lines for each document (1–${MAX_LIMIT}, at most ${MAX_LIMIT_FOR_ALL} without an id), and the id of one document with the line to start after.`,
        );
    }
    const { after, id, limit, mode, q: query } = parsed.data;
    try {
        const result = await researchLibrary.search(
            {
                ...(after !== undefined && { after }),
                ...(id !== undefined && { id }),
                limit:
                    id === undefined
                        ? Math.min(limit, MAX_LIMIT_FOR_ALL)
                        : limit,
                mode,
                query,
            },
            { signal: request.signal },
        );
        return result === null ? notImported() : json(result);
    } catch (error) {
        return unexpected(error, request);
    }
}
