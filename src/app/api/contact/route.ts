import { z } from 'zod';

import { isOwnSite } from '~/lib/book/localAccess';
import { contactMessageSchema } from '~/lib/site/contactMessage';
import { HUMAN_TOKEN_HEADER } from '~/lib/site/humanCheck';
import { captureError, FaultPlace } from '~/server/captureError';
import { addContactMessage } from '~/server/contact/addContactMessage';
import { clientAddress } from '~/server/contact/clientAddress';
import { readLimitedText } from '~/server/contact/readLimitedText';
import { mailSettings } from '~/server/email/mail';
import { humanCheck } from '~/server/humanCheck';

const BODY_LIMIT_BYTES = 32 * 1024;
const JSON_MEDIA_TYPE = 'application/json';
const BAD_REQUEST = 400;
const FORBIDDEN = 403;
const TOO_LARGE = 413;
const UNSUPPORTED_MEDIA_TYPE = 415;
const TOO_MANY_REQUESTS = 429;
const FAILED = 500;
const UNAVAILABLE = 503;

const requestSchema = z.object({
    ...contactMessageSchema.shape,
    id: z.uuid().optional(),
    website: z.string().default(''),
});

export async function POST(request: Request): Promise<Response> {
    const { headers } = request;
    if (!isFromThisSite(headers)) {
        return refusal(FORBIDDEN, 'Send the message from the contact page.');
    }
    if (!isJson(headers.get('content-type'))) {
        return refusal(UNSUPPORTED_MEDIA_TYPE, 'Send the message as JSON.');
    }
    const text = await readLimitedText(request, BODY_LIMIT_BYTES);
    if (text === null) return refusal(TOO_LARGE, 'The message is too large.');
    const parsed = requestSchema.safeParse(jsonIn(text));
    if (!parsed.success) {
        return refusal(BAD_REQUEST, 'The name, email or message is not valid.');
    }
    const { id, website, ...message } = parsed.data;
    if (website !== '') return received();
    if (mailSettings() === null) {
        return refusal(UNAVAILABLE, 'Sending messages is not set up.');
    }
    const verdict = await humanCheck(
        headers.get(HUMAN_TOKEN_HEADER) ?? '',
        'contact',
    );
    if (verdict === 'refused') {
        return refusal(FORBIDDEN, 'The security check was not passed.');
    }
    if (verdict === 'unknown') {
        return refusal(UNAVAILABLE, 'The security check cannot be done now.');
    }
    try {
        const isAdded = await addContactMessage(message, {
            address: clientAddress(headers),
            id,
        });
        return isAdded
            ? received()
            : refusal(TOO_MANY_REQUESTS, 'Too many messages. Try later.');
    } catch (error) {
        captureError(
            error,
            FaultPlace.Contact,
            'A contact message could not be kept',
        );
        return refusal(FAILED, 'The message could not be kept.');
    }
}

function isFromThisSite(headers: Headers): boolean {
    const origin = headers.get('origin');
    return (
        isOwnSite(headers.get('sec-fetch-site')) &&
        origin !== null &&
        URL.canParse(origin) &&
        new URL(origin).host === headers.get('host')
    );
}

function isJson(contentType: null | string): boolean {
    const [mediaType = ''] = (contentType ?? '').split(';', 1);
    return mediaType.trim().toLowerCase() === JSON_MEDIA_TYPE;
}

function jsonIn(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function received(): Response {
    return Response.json(
        { received: true },
        { headers: { 'Cache-Control': 'no-store' } },
    );
}

function refusal(status: number, error: string): Response {
    return Response.json(
        { error },
        { headers: { 'Cache-Control': 'no-store' }, status },
    );
}
