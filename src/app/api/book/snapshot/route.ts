import { failure } from '~/app/api/book/_editing/requests';
import { bookStore, errorResponse, isEtagMatch } from '~/app/api/book/http';
import { memberOnly } from '~/app/api/memberOnly';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { BUILDING_HEADER, ORDER_HEADER } from '~/lib/book/snapshot';
import { buildWhenOutdated, isBookBuilding } from '~/server/book/bookBuilds';
import { ContentStore } from '~/server/book/ContentStore';

export const dynamic = 'force-dynamic';

const KEPT_BUT_RECHECKED = 'private, no-cache';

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
    const wasBuilding = isBookBuilding();
    try {
        const [response, storedOrder] = await Promise.all([
            snapshotResponse(request, hasBody),
            new ContentStore().shaOf(MANIFEST_FILE),
        ]);
        response.headers.set(
            BUILDING_HEADER,
            String(wasBuilding || isBookBuilding()),
        );
        response.headers.set(ORDER_HEADER, storedOrder ?? '');
        return response;
    } catch (error) {
        return failure(error);
    }
}

async function snapshotResponse(
    request: Request,
    hasBody: boolean,
): Promise<Response> {
    const store = await bookStore();
    const raw = await store.readRaw();
    if (!raw) {
        return errorResponse(
            404,
            'The book is being built for the first time; try again in a moment.',
            { hasBody },
        );
    }
    if (!store.isReadable(raw)) {
        return errorResponse(
            503,
            'The stored book cannot be read; it is replaced by the next build.',
            { hasBody },
        );
    }
    const headers = { 'Cache-Control': KEPT_BUT_RECHECKED, ETag: raw.etag };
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
