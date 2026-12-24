import 'server-only';

import { readLimitedText } from '~/server/contact/readLimitedText';
import { describeError } from '~/server/describeError';

const BODY_LIMIT_BYTES = 32 * 1024;
const TOO_LARGE = 413;
const SERVER_ERROR = 500;

type Handler = (request: Request) => Promise<Response>;

export function safeAuthHandler(handler: Handler): Handler {
    return async (request) => {
        const text = await readLimitedText(request, BODY_LIMIT_BYTES);
        if (text === null)
            return refusal(TOO_LARGE, 'The request is too large.');
        try {
            return await handler(
                new Request(request.url, {
                    body: text === '' ? null : text,
                    headers: request.headers,
                    method: request.method,
                }),
            );
        } catch (error) {
            console.error(`The login failed: ${describeError(error)}`);
            return refusal(SERVER_ERROR, 'The login is not available.');
        }
    };
}

function refusal(status: number, message: string): Response {
    return Response.json(
        { message },
        { headers: { 'Cache-Control': 'no-store' }, status },
    );
}
