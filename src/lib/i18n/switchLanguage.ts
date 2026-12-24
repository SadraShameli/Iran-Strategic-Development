import type { Locale } from '~/lib/i18n/Locale';

import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

export function languageUrl(
    { hash, pathname, search }: Pick<Location, 'hash' | 'pathname' | 'search'>,
    next: Locale,
): string {
    return `${localizedPath(splitLocale(pathname).pathname, next)}${search}${hash}`;
}

export function switchLanguage(current: Locale, next: Locale): void {
    if (next !== current) {
        globalThis.location.assign(languageUrl(globalThis.location, next));
    }
}
