import { z } from 'zod';

import { failure, json, jsonBody } from '~/app/api/book/_editing/requests';
import {
    fileSchema,
    revisionSchema,
    sha256Schema,
} from '~/app/api/book/_editing/schemas';
import { errorResponse } from '~/app/api/book/http';
import { memberOnlyAs } from '~/app/api/memberOnly';
import { buildInBackground } from '~/server/book/bookBuilds';
import { BookHistory, RestoreStatus } from '~/server/book/BookHistory';
import { SaveStatus } from '~/server/book/ContentStore';

export const dynamic = 'force-dynamic';

const restoreSchema = z.strictObject({
    file: fileSchema,
    revision: revisionSchema,
    sha256: sha256Schema.nullable(),
});

export const POST = memberOnlyAs(handlePost);

async function handlePost(request: Request, author: string): Promise<Response> {
    const body = await jsonBody(request, restoreSchema);
    if (body instanceof Response) return body;
    const { file, revision, sha256 } = body.value;
    try {
        const result = await new BookHistory().restore({
            author,
            expectedSha: sha256,
            file,
            revision,
        });
        switch (result.status) {
            case RestoreStatus.Missing: {
                return errorResponse(
                    404,
                    `This version does not hold a text of ${file}.`,
                );
            }
            case SaveStatus.Conflict: {
                return json(
                    {
                        current: result.current,
                        error: `${file} changed since you opened it; reload it before restoring.`,
                        file,
                    },
                    409,
                );
            }
            case SaveStatus.Saved: {
                buildInBackground();
                return json({ file: result.file, sha256: result.sha256 });
            }
        }
    } catch (error) {
        return failure(error);
    }
}
