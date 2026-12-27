import { createTranslator } from 'next-intl';

import type { Locale } from '~/lib/i18n/Locale';
import { type Messages, messagesIn } from '~/lib/i18n/messages';
import type { MessageNamespace, Translator } from '~/lib/i18n/Translator';

export function textIn<Namespace extends MessageNamespace>(
    locale: Locale,
    namespace: Namespace,
): Translator<Namespace> {
    return createTranslator<Messages, Namespace>({
        locale,
        messages: messagesIn(locale),
        namespace,
    });
}
