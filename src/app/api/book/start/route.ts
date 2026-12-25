import {
    editedResponse,
    failure,
    jsonBody,
} from '~/app/api/book/_editing/requests';
import { newBookSchema } from '~/app/api/book/_editing/schemas';
import { memberOnlyAs } from '~/app/api/memberOnly';
import { BookEditor } from '~/server/book/BookEditor';

export const dynamic = 'force-dynamic';

export const POST = memberOnlyAs(handlePost);

async function handlePost(request: Request, author: string): Promise<Response> {
    const body = await jsonBody(request, newBookSchema);
    if (body instanceof Response) return body;
    try {
        return editedResponse(
            await new BookEditor().startBook(body.value, author),
        );
    } catch (error) {
        return failure(error);
    }
}
