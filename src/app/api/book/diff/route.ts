import { z } from 'zod';

import { failure, json, queryOf } from '~/app/api/book/_editing/requests';
import { fileSchema, revisionSchema } from '~/app/api/book/_editing/schemas';
import { errorResponse } from '~/app/api/book/http';
import { memberOnly } from '~/app/api/memberOnly';
import { BookHistory } from '~/server/book/BookHistory';

export const dynamic = 'force-dynamic';

const querySchema = z.strictObject({
    file: fileSchema,
    from: revisionSchema,
    to: revisionSchema.optional(),
});

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    const query = queryOf(request, querySchema);
    if (query instanceof Response) return query;
    const { file, from, to = null } = query.value;
    try {
        const diff = await new BookHistory().diff(file, from, to);
        return diff.before === null && diff.after === null
            ? errorResponse(404, `${file} is in neither version.`)
            : json(diff);
    } catch (error) {
        return failure(error);
    }
}
