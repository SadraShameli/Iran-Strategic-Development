import { z } from 'zod';

import {
    failure,
    json,
    jsonBody,
    queryOf,
} from '~/app/api/book/_editing/requests';
import {
    fileSchema,
    sha256Schema,
    textSchema,
} from '~/app/api/book/_editing/schemas';
import { errorResponse, isEtagMatch } from '~/app/api/book/http';
import { memberOnly, memberOnlyAs } from '~/app/api/memberOnly';
import { RevisionKind } from '~/lib/book/revisionKind';
import { buildInBackground } from '~/server/book/bookBuilds';
import { BookHistory } from '~/server/book/BookHistory';
import { ContentStore, SaveStatus } from '~/server/book/ContentStore';

export const dynamic = 'force-dynamic';

const readSchema = z.strictObject({ file: fileSchema.optional() });
const writeSchema = z.strictObject({
    file: fileSchema,
    sha256: sha256Schema.nullable(),
    text: textSchema,
});

export const GET = memberOnly(handleGet);
export const PUT = memberOnlyAs(handlePut);

function etagOf(sha256: string): string {
    return `"${sha256}"`;
}

async function handleGet(request: Request): Promise<Response> {
    const query = queryOf(request, readSchema);
    if (query instanceof Response) return query;
    try {
        const store = new ContentStore();
        const { file } = query.value;
        if (file === undefined) {
            const history = new BookHistory();
            const [files, removed] = await Promise.all([
                store.list(),
                history.removedFiles(),
            ]);
            return json({
                files,
                removed,
                ...(await history.looseTexts(files, removed)),
            });
        }
        const known = request.headers.has('if-none-match')
            ? await store.shaOf(file)
            : null;
        if (known !== null && isEtagMatch(request, etagOf(known))) {
            return new Response(null, {
                headers: { 'Cache-Control': 'no-store', ETag: etagOf(known) },
                status: 304,
            });
        }
        const found = await store.read(file);
        if (found === null) {
            return errorResponse(404, `${file} does not exist yet.`);
        }
        const answer = json(found);
        answer.headers.set('ETag', etagOf(found.sha256));
        return answer;
    } catch (error) {
        return failure(error);
    }
}

async function handlePut(request: Request, author: string): Promise<Response> {
    const body = await jsonBody(request, writeSchema);
    if (body instanceof Response) return body;
    const { file, sha256, text } = body.value;
    try {
        const saved = await new ContentStore().write(file, text, sha256, {
            author,
            kind: sha256 === null ? RevisionKind.Created : RevisionKind.Saved,
        });
        if (saved.status === SaveStatus.Conflict) {
            return json(
                {
                    current: saved.current,
                    error: `${file} changed since you opened it; reload it or keep your text.`,
                    file,
                },
                409,
            );
        }
        buildInBackground();
        return json({ file: saved.file, sha256: saved.sha256 });
    } catch (error) {
        return failure(error);
    }
}
