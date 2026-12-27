import 'server-only';

import { env } from '~/env';
import { CONTACT_EMAIL } from '~/lib/site/contact';
import type { ContactMessage } from '~/lib/site/contactMessage';
import { captureError, FaultPlace } from '~/server/captureError';
import { contactEmailHtml } from '~/server/contact/ContactEmail';

export enum Delivery {
    Failed = 'failed',
    Sent = 'sent',
}

export interface MailSettings {
    readonly from: string;
    readonly key: string;
}

const RESEND_URL = 'https://api.resend.com/emails';
const TIMEOUT_MS = 10_000;
const SUBJECT = 'پیام تازه از فرم تماس وب‌سایت';

export function mailSettings(): MailSettings | null {
    const { CONTACT_FROM: from, RESEND_API_KEY: key } = env;
    return from === undefined || key === undefined ? null : { from, key };
}

export async function sendContactMessage(
    contactMessage: ContactMessage,
    { from, key }: MailSettings,
): Promise<Delivery> {
    const { email, message, name } = contactMessage;
    try {
        const response = await fetch(RESEND_URL, {
            body: JSON.stringify({
                from,
                html: await contactEmailHtml(
                    contactMessage,
                    env.BETTER_AUTH_URL,
                ),
                reply_to: email,
                subject: SUBJECT,
                text: `نام: ${name}\nایمیل: ${email}\n\n${message}`,
                to: [CONTACT_EMAIL],
            }),
            headers: {
                Authorization: `Bearer ${key}`,
                'Content-Type': 'application/json',
            },
            method: 'POST',
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!response.ok) {
            reportUnsent(
                new Error(`Resend answered ${String(response.status)}`),
            );
        }
        return response.ok ? Delivery.Sent : Delivery.Failed;
    } catch (error) {
        reportUnsent(
            new Error(error instanceof Error ? error.name : 'unknown error'),
        );
        return Delivery.Failed;
    }
}

function reportUnsent(reason: Error): void {
    captureError(reason, FaultPlace.Contact, 'Contact message not sent');
}
