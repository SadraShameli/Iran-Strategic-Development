import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

export function getHomeUrl(pathname: string): string {
    return localizedPath('/', splitLocale(pathname).locale);
}
