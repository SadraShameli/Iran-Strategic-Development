import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

export const LOGIN_PATH = '/login';
export const HOME_PATH = '/dashboard';
export const NEXT_PARAM = 'next';

const PRIVATE_PATHS = ['/book', HOME_PATH, '/edit', '/research', '/search'];
const PLACEHOLDER_ORIGIN = 'http://site.invalid';

export function isPrivatePath(pathname: string): boolean {
    return PRIVATE_PATHS.some(
        (path) => pathname === path || pathname.startsWith(`${path}/`),
    );
}

export function loginRedirect(pathname: string, search: string): string {
    const { locale } = splitLocale(pathname);
    const params = new URLSearchParams({
        [NEXT_PARAM]: `${pathname}${search}`,
    });
    return `${localizedPath(LOGIN_PATH, locale)}?${params.toString()}`;
}

export function safeNextPath(next: null | string, fallback: string): string {
    if (!next?.startsWith('/') || !URL.canParse(next, PLACEHOLDER_ORIGIN))
        return fallback;
    const url = new URL(next, PLACEHOLDER_ORIGIN);
    return url.origin === PLACEHOLDER_ORIGIN &&
        isPrivatePath(splitLocale(url.pathname).pathname)
        ? `${url.pathname}${url.search}${url.hash}`
        : fallback;
}
