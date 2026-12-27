import 'server-only';

import { PerBookRoot } from '~/app/api/book/PerBookRoot';
import { SnapshotStore } from '~/server/book/SnapshotStore';

const CLIENT_CLOSED_REQUEST = 499;
export const KEPT_BUT_RECHECKED = 'private, no-cache';

const NEVER_KEPT = { 'Cache-Control': 'no-store' };
const WEAK_PREFIX = /^W\//u;

const stores = new PerBookRoot(() => SnapshotStore.open());

export function bookStore(): Promise<SnapshotStore> {
    return stores.get();
}

export function errorResponse(
    status: number,
    message: string,
    { hasBody = true }: { readonly hasBody?: boolean } = {},
): Response {
    const init = { headers: NEVER_KEPT, status };
    return hasBody
        ? Response.json({ error: message }, init)
        : new Response(null, init);
}

export function isEtagMatch(request: Request, etag: string): boolean {
    const header = request.headers.get('if-none-match');
    if (!header) return false;
    if (header.trim() === '*') return true;
    const wanted = withoutWeakPrefix(etag);
    return header.split(',').some((tag) => withoutWeakPrefix(tag) === wanted);
}

export function leftResponse(): Response {
    return new Response(null, {
        headers: NEVER_KEPT,
        status: CLIENT_CLOSED_REQUEST,
    });
}

function withoutWeakPrefix(tag: string): string {
    return tag.trim().replace(WEAK_PREFIX, '');
}
