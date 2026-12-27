import type { Locale } from '~/lib/i18n/Locale';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

export const LOGIN_PATH = '/login';
export const HOME_PATH = '/dashboard';
export const NEXT_PARAM = 'next';
export const REQUESTED_ADDRESS_HEADER = 'x-requested-address';

export const PRIVATE_PATHS: readonly string[] = [
    '/book',
    HOME_PATH,
    '/edit',
    '/research',
    '/search',
];
const PLACEHOLDER_ORIGIN = 'http://site.invalid';

export function isPrivatePath(pathname: string): boolean {
    return PRIVATE_PATHS.some(
        (path) => pathname === path || pathname.startsWith(`${path}/`),
    );
}

export function loginRedirect(address: string): string {
    const { locale } = splitLocale(address);
    const params = new URLSearchParams({ [NEXT_PARAM]: address });
    return `${localizedPath(LOGIN_PATH, locale)}?${params.toString()}`;
}

export function safeNextPath(next: null | string, locale: Locale): string {
    const fallback = localizedPath(HOME_PATH, locale);
    if (!next?.startsWith('/') || !URL.canParse(next, PLACEHOLDER_ORIGIN))
        return fallback;
    const url = new URL(next, PLACEHOLDER_ORIGIN);
    const { pathname } = splitLocale(url.pathname);
    return url.origin === PLACEHOLDER_ORIGIN && isPrivatePath(pathname)
        ? `${localizedPath(pathname, locale)}${url.search}${url.hash}`
        : fallback;
}
