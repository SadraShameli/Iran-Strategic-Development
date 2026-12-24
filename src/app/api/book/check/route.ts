import { z } from 'zod';

import { failure, json, jsonBody } from '~/app/api/book/_editing/requests';
import { fileSchema, textSchema } from '~/app/api/book/_editing/schemas';
import { errorResponse } from '~/app/api/book/http';
import { memberOnly } from '~/app/api/memberOnly';
import { contentPathOf, MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { checkDraft, manifestProblems } from '~/lib/book/editing/draftCheck';
import { ContentStore } from '~/server/book/ContentStore';

export const dynamic = 'force-dynamic';

const draftSchema = z.strictObject({ file: fileSchema, text: textSchema });

export const POST = memberOnly(handlePost);

async function handlePost(request: Request): Promise<Response> {
    const body = await jsonBody(request, draftSchema);
    if (body instanceof Response) return body;
    const file = contentPathOf(body.value.file);
    if (file === null) {
        return errorResponse(
            400,
            `${body.value.file} is not a chapter file or book.yml inside content/book`,
        );
    }
    try {
        const manuscript = await new ContentStore().manuscript();
        const { issues, subject } = manuscript.underCheck();
        if (subject === null) {
            return json({ problems: manifestProblems(issues, MANIFEST_FILE) });
        }
        return json({
            problems: checkDraft(subject, { file, text: body.value.text }),
        });
    } catch (error) {
        return failure(error);
    }
}
