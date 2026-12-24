import { DEFAULT_LOCALE, type Locale, LOCALES } from '~/lib/i18n/Locale';

export interface LocalizedPath {
    readonly locale: Locale;
    readonly pathname: string;
}

export function localizedPath(pathname: string, locale: Locale): string {
    if (locale === DEFAULT_LOCALE) return pathname;
    return pathname === '/' ? `/${locale}` : `/${locale}${pathname}`;
}

export function splitLocale(pathname: string): LocalizedPath {
    const segment = pathname.split('/', 2)[1]?.toLowerCase();
    const locale = LOCALES.find((candidate) => candidate === segment);
    if (locale === undefined) return { locale: DEFAULT_LOCALE, pathname };
    const rest = pathname.slice(locale.length + 1);
    return { locale, pathname: rest === '' ? '/' : rest };
}
