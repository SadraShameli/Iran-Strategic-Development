import 'server-only';

import { readLimitedText } from '~/server/contact/readLimitedText';
import { describeError } from '~/server/describeError';

const BODY_LIMIT_BYTES = 32 * 1024;
const TOO_LARGE = 413;
const SERVER_ERROR = 500;
const SIGN_OUT = '/sign-out';

type Handler = (request: Request) => Promise<Response>;

export function safeAuthHandler(handler: Handler): Handler {
    return async (request) => {
        const text = await readLimitedText(request, BODY_LIMIT_BYTES);
        if (text === null)
            return refusal(TOO_LARGE, 'The request is too large.');
        try {
            const answer = await handler(
                new Request(request.url, {
                    body: text === '' ? null : text,
                    headers: request.headers,
                    method: request.method,
                }),
            );
            return isSignedOut(request, answer) ? withoutKept(answer) : answer;
        } catch (error) {
            console.error(`The login failed: ${describeError(error)}`);
            return refusal(SERVER_ERROR, 'The login is not available.');
        }
    };
}

function isSignedOut(request: Request, { ok }: Response): boolean {
    return ok && new URL(request.url).pathname.endsWith(SIGN_OUT);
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
