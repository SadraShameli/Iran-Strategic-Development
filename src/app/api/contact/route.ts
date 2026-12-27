import { z } from 'zod';

import { isOwnSite } from '~/lib/book/localAccess';
import { contactMessageSchema } from '~/lib/site/contactMessage';
import { clientAddress } from '~/server/contact/clientAddress';
import { readLimitedText } from '~/server/contact/readLimitedText';
import {
    Delivery,
    mailSettings,
    sendContactMessage,
} from '~/server/contact/sendContactMessage';
import { SendingLimit } from '~/server/contact/SendingLimit';

const BODY_LIMIT_BYTES = 32 * 1024;
const JSON_MEDIA_TYPE = 'application/json';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const BAD_REQUEST = 400;
const FORBIDDEN = 403;
const TOO_LARGE = 413;
const UNSUPPORTED_MEDIA_TYPE = 415;
const TOO_MANY_REQUESTS = 429;
const BAD_GATEWAY = 502;
const UNAVAILABLE = 503;

const requestSchema = z.object({
    ...contactMessageSchema.shape,
    website: z.string().default(''),
});

const limit = new SendingLimit({
    inTotal: 90,
    perAddress: 5,
    totalWindowMs: DAY_MS,
    windowMs: HOUR_MS,
    withoutAddress: 30,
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
    const { website, ...message } = parsed.data;
    if (website !== '') return sent();
    const settings = mailSettings();
    if (settings === null) {
        return refusal(UNAVAILABLE, 'Sending messages is not set up.');
    }
    const address = clientAddress(headers);
    const now = Date.now();
    if (!limit.allows(address, now)) {
        return refusal(TOO_MANY_REQUESTS, 'Too many messages. Try later.');
    }
    const delivery = await sendContactMessage(message, settings);
    if (delivery === Delivery.Sent) return sent();
    limit.giveBack(address, now);
    return refusal(BAD_GATEWAY, 'The message could not be sent.');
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

function refusal(status: number, error: string): Response {
    return Response.json(
        { error },
        { headers: { 'Cache-Control': 'no-store' }, status },
    );
}

function sent(): Response {
    return Response.json(
        { sent: true },
        { headers: { 'Cache-Control': 'no-store' } },
    );
}
