import { LOGIN_PATH } from '~/lib/access/privateRoutes';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

export function openLogin(): void {
    const { locale } = splitLocale(globalThis.location.pathname);
    globalThis.open(localizedPath(LOGIN_PATH, locale), '_blank', 'noopener');
}
