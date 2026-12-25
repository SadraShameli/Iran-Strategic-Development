import { z } from 'zod';

import { failure, json, queryOf } from '~/app/api/book/_editing/requests';
import { fileSchema, revisionSchema } from '~/app/api/book/_editing/schemas';
import { memberOnly } from '~/app/api/memberOnly';
import { BookHistory } from '~/server/book/BookHistory';

export const dynamic = 'force-dynamic';

const querySchema = z.strictObject({
    before: revisionSchema.optional(),
    file: fileSchema,
});

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    const query = queryOf(request, querySchema);
    if (query instanceof Response) return query;
    const { before, file } = query.value;
    try {
        return json({
            file,
            ...(await new BookHistory().page(file, before)),
        });
    } catch (error) {
        return failure(error);
    }
}
