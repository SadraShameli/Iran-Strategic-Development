import 'server-only';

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
    return entry.access === Access.Refused
        ? Response.json(
              { error: 'Sign in to read the book.' },
              {
                  headers: { 'Cache-Control': 'no-store' },
                  status: UNAUTHORIZED,
              },
          )
        : answer(entry);
}
