import { Heading, Hr, Link, Text } from 'react-email';

import { Locale } from '~/lib/i18n/Locale';
import { persianContactMessages } from '~/lib/i18n/messages/fa/contact';
import type { ContactMessage } from '~/lib/site/contactMessage';
import { MailLayout } from '~/server/email/mail-layout';
import { Written } from '~/server/email/written';

const HEADING = 'پیام تازه';
const PREVIEW_LIMIT = 120;

export function ContactEmail({
    message: { email, message, name },
    site,
}: {
    readonly message: ContactMessage;
    readonly site: string;
}) {
    const labels = persianContactMessages.form;
    return (
        <MailLayout
            details={{ site }}
            direction="rtl"
            language={Locale.Persian}
            preview={`${name}: ${message}`.slice(0, PREVIEW_LIMIT)}
            title={HEADING}
        >
            <Heading className="text-ink m-0 mb-6 text-2xl font-semibold">
                {HEADING}
            </Heading>
            <Label>{labels.name}</Label>
            <Text className="text-ink m-0 mb-4 text-base/7 [word-break:break-word]">
                <span dir="auto">{name}</span>
            </Text>
            <Label>{labels.email}</Label>
            <Text className="m-0 text-base/7 [word-break:break-word]">
                <Link
                    className="text-link underline"
                    dir="ltr"
                    href={`mailto:${email}`}
                >
                    {email}
                </Link>
            </Text>
            <Hr className="border-line my-6" />
            <Label>{labels.message}</Label>
            <Written
                className="text-ink m-0 text-base/8 [word-break:break-word] whitespace-pre-wrap"
                text={message}
            />
        </MailLayout>
    );
}

function Label({ children }: Readonly<{ children: string }>) {
    return (
        <Text className="text-quiet m-0 mb-1 text-xs font-semibold">
            {children}
        </Text>
    );
}
