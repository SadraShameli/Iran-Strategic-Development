import type { Translated } from '~/lib/i18n/messages/Translated';

import { Locale } from '~/lib/i18n/Locale';
import { englishMessages } from '~/lib/i18n/messages/en';
import { persianMessages } from '~/lib/i18n/messages/fa';

export type Messages = typeof englishMessages;

const MESSAGES: Readonly<Record<Locale, Translated<Messages>>> = {
    [Locale.English]: englishMessages,
    [Locale.Persian]: persianMessages,
};

export function messagesIn(locale: Locale): Messages {
    return MESSAGES[locale];
}
