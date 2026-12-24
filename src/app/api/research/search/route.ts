import { z } from 'zod';

import { memberOnly } from '~/app/api/memberOnly';
import {
    badRequest,
    json,
    notImported,
    researchLibrary,
    unexpected,
} from '~/app/api/research/library';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { MatchMode } from '~/lib/book/search/PersianPattern';

export const dynamic = 'force-dynamic';

const MAX_QUERY_LENGTH = 200;
const DEFAULT_LIMIT = 200;
const MAX_LIMIT = 1000;

const requestSchema = z.object({
    kind: z.enum(DocumentKind).optional(),
    limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
    mode: z.enum(MatchMode).default(MatchMode.Substring),
    q: z.string().trim().min(1).max(MAX_QUERY_LENGTH),
});

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    const parsed = requestSchema.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) {
        return badRequest(
            `Expected q (1–${MAX_QUERY_LENGTH} characters), an optional mode, kind and limit (1–${MAX_LIMIT}).`,
        );
    }
    const { kind, limit, mode, q: query } = parsed.data;
    try {
        const result = await researchLibrary.search(
            { ...(kind !== undefined && { kind }), limit, mode, query },
            { signal: request.signal },
        );
        return result === null ? notImported() : json(result);
    } catch (error) {
        return unexpected(error);
    }
}
