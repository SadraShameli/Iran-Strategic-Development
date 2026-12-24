import { defineRouting } from 'next-intl/routing';

import { DEFAULT_LOCALE, LOCALES } from '~/lib/i18n/Locale';

export const routing = defineRouting({
    alternateLinks: false,
    defaultLocale: DEFAULT_LOCALE,
    localeCookie: false,
    localeDetection: false,
    localePrefix: 'as-needed',
    locales: LOCALES,
});
