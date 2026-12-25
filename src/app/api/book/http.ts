import 'server-only';

import { PerBookRoot } from '~/app/api/book/PerBookRoot';
import { SnapshotStore } from '~/server/book/SnapshotStore';

const CLIENT_CLOSED_REQUEST = 499;
const WEAK_PREFIX = /^W\//u;

const stores = new PerBookRoot(() => SnapshotStore.open());

export function bookStore(): Promise<SnapshotStore> {
    return stores.get();
}

export function errorResponse(
    status: number,
    message: string,
    options: {
        readonly cacheControl?: string;
        readonly hasBody?: boolean;
    } = {},
): Response {
    const headers = options.cacheControl
        ? { 'Cache-Control': options.cacheControl }
        : undefined;
    return options.hasBody === false
        ? new Response(null, { headers, status })
        : Response.json({ error: message }, { headers, status });
}

export function isEtagMatch(request: Request, etag: string): boolean {
    const header = request.headers.get('if-none-match');
    if (!header) return false;
    if (header.trim() === '*') return true;
    const wanted = withoutWeakPrefix(etag);
    return header.split(',').some((tag) => withoutWeakPrefix(tag) === wanted);
}

export function leftResponse(): Response {
    return new Response(null, { status: CLIENT_CLOSED_REQUEST });
}

function withoutWeakPrefix(tag: string): string {
    return tag.trim().replace(WEAK_PREFIX, '');
}
