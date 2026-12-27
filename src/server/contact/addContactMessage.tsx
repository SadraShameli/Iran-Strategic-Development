import 'server-only';
import { env } from '~/env';
import { CONTACT_EMAIL } from '~/lib/site/contact';
import type { ContactMessage } from '~/lib/site/contactMessage';
import { ContactEmail } from '~/server/contact/ContactEmail';
import { db } from '~/server/db';
import type { LettermintSettings } from '~/server/email/lettermint';
import { MailQueue } from '~/server/email/mail-queue';
import { MAIL_RULES } from '~/server/email/rules';

const HOUR_MS = 60 * 60 * 1000;
const MOST_FROM_ONE = 5;
const MOST_WITHOUT_ADDRESS = 30;
const SUBJECT = 'پیام تازه از فرم تماس وب‌سایت';

const queue = new MailQueue(MAIL_RULES);

export function addContactMessage(
    message: ContactMessage,
    {
        address,
        id,
        settings: { from },
    }: {
        readonly address: null | string;
        readonly id?: string | undefined;
        readonly settings: LettermintSettings;
    },
): Promise<boolean> {
    return queue.add(
        db,
        {
            content: (
                <ContactEmail message={message} site={env.BETTER_AUTH_URL} />
            ),
            from,
            id,
            kind: 'contact',
            replyTo: message.email,
            subject: SUBJECT,
            to: CONTACT_EMAIL,
        },
        [
            {
                most: address === null ? MOST_WITHOUT_ADDRESS : MOST_FROM_ONE,
                name: `visitor ${String(address)}`,
                withinMs: HOUR_MS,
            },
        ],
    );
}
