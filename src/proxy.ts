import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse, type ProxyConfig } from 'next/server';

import {
    isPrivatePath,
    loginRedirect,
    REQUESTED_ADDRESS_HEADER,
} from '~/lib/access/privateRoutes';
import { isRefusedRead, READ_REFUSAL } from '~/lib/book/localAccess';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

const FORBIDDEN = 403;
const MOVED_FOR_GOOD = 308;
const SENT_ELSEWHERE = 307;
const API_PREFIX = '/api/';
const MISSING_PATH = '/missing';

export const config = {
    matcher: [
        '/api/book/:path*',
        '/api/research/:path*',
        '/((?!api/|_next/|.*[.].*).*)',
        '/((?!api/|_next/).*%.*)',
        '/(book|dashboard|edit|research|search)/:path*',
        '/(boek|overzicht|bewerken|onderzoek|zoeken)/:path*',
        '/(en|fa|nl)/(book|dashboard|edit|research|search)/:path*',
        '/(en|fa|nl)/(boek|overzicht|bewerken|onderzoek|zoeken)/:path*',
    ],
} satisfies ProxyConfig;

export function proxy(request: NextRequest): Response {
    const { pathname, search } = request.nextUrl;
    if (pathname.startsWith(API_PREFIX)) return localRead(request);
    const { locale, pathname: page } = splitLocale(pathname);
    if (!isReadable(pathname)) {
        return redirectTo(request, localizedPath(MISSING_PATH, locale));
    }
    const address = localizedPath(page, locale);
    const isSignedOut =
        process.env.NODE_ENV !== 'development' &&
        getSessionCookie(request) === null;
    if (isSignedOut && isPrivatePath(page)) {
        return redirectTo(request, loginRedirect(`${address}${search}`));
    }
    if (address !== pathname) {
        return redirectTo(request, `${address}${search}`, MOVED_FOR_GOOD);
    }
    const headers = new Headers(request.headers);
    headers.set(REQUESTED_ADDRESS_HEADER, `${address}${search}`);
    const shown = page === '/' ? `/${locale}` : `/${locale}${page}`;
    return shown === pathname
        ? NextResponse.next({ request: { headers } })
        : NextResponse.rewrite(new URL(`${shown}${search}`, request.url), {
              request: { headers },
          });
}

function isReadable(pathname: string): boolean {
    try {
        decodeURIComponent(pathname);
        return true;
    } catch {
        return false;
    }
}

function localRead(request: NextRequest): Response {
    const isRefused = isRefusedRead({
        host: request.headers.get('host'),
        isDevelopment: process.env.NODE_ENV === 'development',
        site: request.headers.get('sec-fetch-site'),
        url: request.url,
    });
    return isRefused
        ? Response.json(
              { error: READ_REFUSAL },
              { headers: { 'Cache-Control': 'no-store' }, status: FORBIDDEN },
          )
        : NextResponse.next();
}

function redirectTo(
    request: NextRequest,
    target: string,
    status = SENT_ELSEWHERE,
): Response {
    return NextResponse.redirect(new URL(target, request.url), status);
}
