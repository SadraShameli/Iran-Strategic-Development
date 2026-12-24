import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { env } from '~/env';
import { CONTACT_EMAIL } from '~/lib/site/contact';
import { contactEmailHtml } from '~/server/contact/ContactEmail';
import {
    Delivery,
    sendContactMessage,
} from '~/server/contact/sendContactMessage';

const SETTINGS = { from: 'Site <site@example.org>', key: 'secret-key' };
const MESSAGE = {
    email: 'reader@example.org',
    message: 'متن محرمانه\n<b>دو</b>',
    name: 'خواننده',
};

const send = vi.fn<typeof fetch>();
const complaints: string[] = [];

beforeEach(() => {
    complaints.length = 0;
    send.mockReset().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', send);
    vi.spyOn(console, 'error').mockImplementation((...parts) => {
        complaints.push(parts.map(String).join(' '));
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('sendContactMessage', () => {
    it('sends styled and plain text to the author, to be answered to the visitor', async () => {
        await expect(sendContactMessage(MESSAGE, SETTINGS)).resolves.toBe(
            Delivery.Sent,
        );

        expect(send).toHaveBeenCalledOnce();
        const [url, options] = send.mock.calls[0] ?? [];
        expect(url).toBe('https://api.resend.com/emails');
        expect(options?.method).toBe('POST');
        expect(new Headers(options?.headers).get('authorization')).toBe(
            'Bearer secret-key',
        );
        expect(options?.signal).toBeInstanceOf(AbortSignal);
        expect(await new Response(options?.body).json()).toEqual({
            from: SETTINGS.from,
            html: await contactEmailHtml(MESSAGE, env.BETTER_AUTH_URL),
            reply_to: MESSAGE.email,
            subject: 'پیام تازه از فرم تماس وب‌سایت',
            text: 'نام: خواننده\nایمیل: reader@example.org\n\nمتن محرمانه\n<b>دو</b>',
            to: [CONTACT_EMAIL],
        });
    });

    it.each([
        [
            'a refusal',
            () => Promise.resolve(new Response('bad key', { status: 401 })),
            'Resend answered 401',
        ],
        [
            'a timeout',
            () =>
                Promise.reject(
                    new DOMException('secret-key timed out', 'TimeoutError'),
                ),
            'TimeoutError',
        ],
    ])(
        'tells that sending failed on %s and logs neither the message nor the key',
        async (_, answer, reason) => {
            send.mockImplementation(answer);

            await expect(sendContactMessage(MESSAGE, SETTINGS)).resolves.toBe(
                Delivery.Failed,
            );
            expect(complaints.join('\n')).toContain(reason);
            expect(complaints.join('\n')).not.toMatch(
                /secret-key|reader@|محرمانه|خواننده/u,
            );
        },
    );
});
