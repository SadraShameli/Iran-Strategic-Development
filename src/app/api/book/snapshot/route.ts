import { bookStore, errorResponse, isEtagMatch } from '~/app/api/book/http';
import { memberOnly } from '~/app/api/memberOnly';
import { buildWhenOutdated } from '~/server/book/bookBuilds';

export const dynamic = 'force-dynamic';

const NO_STORE = 'no-store';

export const GET = memberOnly(handleGet);
export const HEAD = memberOnly(handleHead);

function handleGet(request: Request): Promise<Response> {
    return respond(request, true);
}

function handleHead(request: Request): Promise<Response> {
    return respond(request, false);
}

async function respond(request: Request, hasBody: boolean): Promise<Response> {
    buildWhenOutdated();
    const store = await bookStore();
    const raw = await store.readRaw();
    if (!raw) {
        return errorResponse(
            404,
            'The book is being built for the first time; try again in a moment.',
            {
                cacheControl: NO_STORE,
                hasBody,
            },
        );
    }
    const headers = { 'Cache-Control': NO_STORE, ETag: raw.etag };
    if (isEtagMatch(request, raw.etag)) {
        return new Response(null, { headers, status: 304 });
    }
    return new Response(hasBody ? raw.body : null, {
        headers: {
            ...headers,
            'Content-Type': 'application/json; charset=utf-8',
        },
    });
}
