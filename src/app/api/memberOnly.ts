import 'server-only';

import { MEMBER_HEADER } from '~/lib/book/snapshot';
import {
    Access,
    type AdmittedEntry,
    authorOf,
    entryFor,
} from '~/server/access/member';

const UNAUTHORIZED = 401;

type Handler<Rest extends unknown[]> = (
    request: Request,
    ...rest: Rest
) => Promise<Response> | Response;

export function memberOnly<Rest extends unknown[]>(
    handler: Handler<Rest>,
): (request: Request, ...rest: Rest) => Promise<Response> {
    return (request, ...rest) =>
        admitted(request, () => handler(request, ...rest));
}

export function memberOnlyAs(
    handler: Handler<[author: string]>,
): (request: Request) => Promise<Response> {
    return (request) =>
        admitted(request, (entry) => handler(request, authorOf(entry)));
}

async function admitted(
    request: Request,
    answer: (entry: AdmittedEntry) => Promise<Response> | Response,
): Promise<Response> {
    const entry = await entryFor(request.headers);
    if (entry.access === Access.Refused) {
        return Response.json(
            { error: 'Sign in to read the book.' },
            { headers: { 'Cache-Control': 'no-store' }, status: UNAUTHORIZED },
        );
    }
    const response = await answer(entry);
    if (entry.access === Access.Member) {
        response.headers.set(MEMBER_HEADER, entry.member.id);
    }
    return response;
}
