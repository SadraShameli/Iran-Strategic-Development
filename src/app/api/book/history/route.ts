import { z } from 'zod';

import { failure, json, queryOf } from '~/app/api/book/_editing/requests';
import { fileSchema } from '~/app/api/book/_editing/schemas';
import { memberOnly } from '~/app/api/memberOnly';
import { BookHistory } from '~/server/book/BookHistory';

export const dynamic = 'force-dynamic';

const querySchema = z.strictObject({ file: fileSchema });

export const GET = memberOnly(handleGet);

async function handleGet(request: Request): Promise<Response> {
    const query = queryOf(request, querySchema);
    if (query instanceof Response) return query;
    try {
        return json({
            file: query.value.file,
            versions: await new BookHistory().versions(query.value.file),
        });
    } catch (error) {
        return failure(error);
    }
}
