import { Heading, Hr, Link, render, Text } from 'react-email';

import type { ContactMessage } from '~/lib/site/contactMessage';

import { persianContactMessages } from '~/lib/i18n/messages/fa/contact';
import { BaseEmail } from '~/server/email/BaseEmail';

const HEADING = 'پیام تازه';
const PREVIEW_LIMIT = 120;

interface ContactEmailProperties {
    readonly message: ContactMessage;
    readonly site: string;
}

export function contactEmailHtml(
    message: ContactMessage,
    site: string,
): Promise<string> {
    return render(<ContactEmail message={message} site={site} />);
}

function ContactEmail({
    message: { email, message, name },
    site,
}: ContactEmailProperties) {
    const labels = persianContactMessages.form;
    return (
        <BaseEmail
            preview={`${name}: ${message}`.slice(0, PREVIEW_LIMIT)}
            site={site}
        >
            <Heading className="m-0 mb-6 text-2xl font-semibold text-foreground">
                {HEADING}
            </Heading>
            <Label>{labels.name}</Label>
            <Text className="m-0 mb-4 text-base/7 [word-break:break-word] text-foreground">
                <span dir="auto">{name}</span>
            </Text>
            <Label>{labels.email}</Label>
            <Text className="m-0 text-base/7 [word-break:break-word]">
                <Link
                    className="text-signal underline"
                    dir="ltr"
                    href={`mailto:${email}`}
                >
                    {email}
                </Link>
            </Text>
            <Hr className="my-6 border-border" />
            <Label>{labels.message}</Label>
            <Text
                className="m-0 text-base/8 [word-break:break-word] whitespace-pre-wrap text-foreground"
                dir="auto"
            >
                {message}
            </Text>
        </BaseEmail>
    );
}

function Label({ children }: Readonly<{ children: string }>) {
    return (
        <Text className="m-0 mb-1 text-xs font-semibold text-muted-foreground">
            {children}
        </Text>
    );
}
