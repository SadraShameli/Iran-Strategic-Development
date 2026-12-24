import { DEFAULT_LOCALE, type Locale, LOCALES } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';

export interface PageAddresses {
    readonly canonical: string;
    readonly languages: Record<string, string>;
}

export function pageAddresses(
    site: string,
    pathname: string,
    locale: Locale,
): PageAddresses {
    const addressIn = (language: Locale) =>
        new URL(localizedPath(pathname, language), site).href;
    return {
        canonical: addressIn(locale),
        languages: {
            ...Object.fromEntries(
                LOCALES.map((language) => [language, addressIn(language)]),
            ),
            'x-default': addressIn(DEFAULT_LOCALE),
        },
    };
}
