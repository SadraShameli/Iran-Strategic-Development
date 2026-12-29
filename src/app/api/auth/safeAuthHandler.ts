import 'server-only';

import { isPageOf } from '~/server/access/member';
import { captureError, FaultPlace } from '~/server/captureError';
import { VISITOR_HEADER } from '~/server/clientAddressSource';
import { fullClientAddress } from '~/server/contact/clientAddress';
import { readLimitedText } from '~/server/contact/readLimitedText';

const BODY_LIMIT_BYTES = 32 * 1024;
const TOO_LARGE = 413;
const SERVER_ERROR = 500;
const UNAUTHORIZED = 401;
const SIGN_OUT = '/sign-out';

type Handler = (request: Request) => Promise<Response>;
type MemberOf = (headers: Headers) => Promise<null | { readonly id: string }>;

export function safeAuthHandler(handler: Handler, memberOf: MemberOf): Handler {
    return async (request) => {
        const text = await readLimitedText(request, BODY_LIMIT_BYTES);
        if (text === null)
            return refusal(TOO_LARGE, 'The request is too large.');
        try {
            if (isSignOut(request) && !(await isOwnLogin(request, memberOf))) {
                return refusal(UNAUTHORIZED, 'Somebody else is logged in now.');
            }
            const answer = await handler(
                new Request(request.url, {
                    body: text === '' ? null : text,
                    headers: withVisitor(request.headers),
                    method: request.method,
                }),
            );
            return isSignOut(request) && answer.ok
                ? withoutKept(answer)
                : answer;
        } catch (error) {
            captureError(error, FaultPlace.Login, 'The login failed');
            return refusal(SERVER_ERROR, 'The login is not available.');
        }
    };
}

async function isOwnLogin(
    { headers }: Request,
    memberOf: MemberOf,
): Promise<boolean> {
    const member = await memberOf(headers);
    return member === null || isPageOf(member.id, headers);
}

function isSignOut({ url }: Request): boolean {
    return new URL(url).pathname.endsWith(SIGN_OUT);
}

function refusal(status: number, message: string): Response {
    return Response.json(
        { message },
        { headers: { 'Cache-Control': 'no-store' }, status },
    );
}

function withoutKept(answer: Response): Response {
    const headers = new Headers(answer.headers);
    headers.set('Clear-Site-Data', '"cache"');
    return new Response(answer.body, { headers, status: answer.status });
}

function withVisitor(headers: Headers): Headers {
    const passed = new Headers(headers);
    const address = fullClientAddress(headers);
    if (address === null) passed.delete(VISITOR_HEADER);
    else passed.set(VISITOR_HEADER, address);
    return passed;
}
