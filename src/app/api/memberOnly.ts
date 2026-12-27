import 'server-only';

import { MEMBER_HEADER } from '~/lib/book/snapshot';
import {
    Access,
    type AdmittedEntry,
    authorOf,
    entryFor,
    isPageOf,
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
        admitted(request, (entry) =>
            entry.access === Access.Local ||
            isPageOf(entry.member.id, request.headers)
                ? handler(request, authorOf(entry))
                : refused('This page belongs to another login.'),
        );
}

async function admitted(
    request: Request,
    answer: (entry: AdmittedEntry) => Promise<Response> | Response,
): Promise<Response> {
    const entry = await entryFor(request.headers);
    if (entry.access === Access.Refused) {
        return refused('Sign in to read the book.');
    }
    const response = await answer(entry);
    if (entry.access === Access.Member) {
        response.headers.set(MEMBER_HEADER, entry.member.id);
    }
    return response;
}

function refused(error: string): Response {
    return Response.json(
        { error },
        { headers: { 'Cache-Control': 'no-store' }, status: UNAUTHORIZED },
    );
}
