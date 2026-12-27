import { keepPage } from '~/lib/i18n/keptPage';
import type { Locale } from '~/lib/i18n/Locale';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';
import { leaveFor } from '~/lib/request/leaveFor';

export function languageUrl(
    { hash, pathname, search }: Pick<Location, 'hash' | 'pathname' | 'search'>,
    next: Locale,
): string {
    return `${localizedPath(splitLocale(pathname).pathname, next)}${search}${hash}`;
}

export async function switchLanguage(
    current: Locale,
    next: Locale,
): Promise<void> {
    if (next === current) return;
    const { hash, pathname, search } = globalThis.location;
    const place = keepPage(localizedPath(splitLocale(pathname).pathname, next));
    await leaveFor(
        languageUrl({ hash: place ? '' : hash, pathname, search }, next),
    );
}
