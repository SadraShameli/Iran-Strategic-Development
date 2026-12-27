import { getRequestConfig } from 'next-intl/server';
import { locale as rootLocale } from 'next/root-params';

import { compiledMessagesIn } from '~/lib/i18n/compiledMessages';
import { DEFAULT_LOCALE, isLocale, type Locale } from '~/lib/i18n/Locale';

const requestConfig = getRequestConfig(async ({ locale }) => {
    const requested = locale ?? (await pageLocale());
    return { locale: requested, messages: compiledMessagesIn(requested) };
});

export default requestConfig;

async function pageLocale(): Promise<Locale> {
    const segment = await rootLocale();
    return isLocale(segment) ? segment : DEFAULT_LOCALE;
}
