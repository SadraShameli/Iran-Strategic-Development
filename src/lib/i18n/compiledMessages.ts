import compile from '@eloqnt/icu-minify/compile';

import type { Locale } from '~/lib/i18n/Locale';

import { type Messages, messagesIn } from '~/lib/i18n/messages';

const compiled = new Map<Locale, Messages>();

export function compiledMessagesIn(locale: Locale): Messages {
    const known = compiled.get(locale);
    if (known) return known;
    const messages = compiledIn(messagesIn(locale)) as Messages;
    compiled.set(locale, messages);
    return messages;
}

function compiledIn(texts: object): object {
    return Object.fromEntries(
        Object.entries(texts).map(([name, text]: [string, object | string]) => [
            name,
            typeof text === 'string'
                ? structuredClone(compile(text))
                : compiledIn(text),
        ]),
    );
}
