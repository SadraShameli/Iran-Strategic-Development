import {
    editedResponse,
    failure,
    jsonBody,
} from '~/app/api/book/_editing/requests';
import { startSchema } from '~/app/api/book/_editing/schemas';
import { memberOnlyAs } from '~/app/api/memberOnly';
import { BookEditor } from '~/server/book/BookEditor';

export const dynamic = 'force-dynamic';

export const POST = memberOnlyAs(handlePost);

async function handlePost(request: Request, author: string): Promise<Response> {
    const body = await jsonBody(request, startSchema);
    if (body instanceof Response) return body;
    const { entry, expect, manifestSha, title } = body.value;
    try {
        return editedResponse(
            await new BookEditor().startWriting(
                entry,
                { expect, manifestSha },
                author,
                title,
            ),
        );
    } catch (error) {
        return failure(error);
    }
}
