import type { Locale } from '~/lib/i18n/Locale';

import { keepPage } from '~/lib/i18n/keptPage';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

export function languageUrl(
    { hash, pathname, search }: Pick<Location, 'hash' | 'pathname' | 'search'>,
    next: Locale,
): string {
    return `${localizedPath(splitLocale(pathname).pathname, next)}${search}${hash}`;
}

export function switchLanguage(current: Locale, next: Locale): void {
    if (next === current) return;
    const { hash, pathname, search } = globalThis.location;
    const place = keepPage(localizedPath(splitLocale(pathname).pathname, next));
    globalThis.location.assign(
        languageUrl({ hash: place ? '' : hash, pathname, search }, next),
    );
}
