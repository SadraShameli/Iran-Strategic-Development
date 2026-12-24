import { writeSidebarCookie } from '~/components/ui/sidebarCookie';

export const SIDEBAR_WIDTH_COOKIE = 'sidebar-width';
export const DEFAULT_SIDEBAR_WIDTH = 288;
export const MIN_SIDEBAR_WIDTH = 224;
export const MAX_SIDEBAR_WIDTH = 640;

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export function clampSidebarWidth(width: number): number {
    return Math.min(
        Math.max(Math.round(width), MIN_SIDEBAR_WIDTH),
        MAX_SIDEBAR_WIDTH,
    );
}

export function parseSidebarWidth(value: null | string | undefined): number {
    const width = Number(value);
    return value && Number.isFinite(width) && width > 0
        ? clampSidebarWidth(width)
        : DEFAULT_SIDEBAR_WIDTH;
}

export function readSidebarWidth(): number {
    const prefix = `${SIDEBAR_WIDTH_COOKIE}=`;
    const cookie = document.cookie
        .split('; ')
        .find((entry) => entry.startsWith(prefix));
    return parseSidebarWidth(cookie?.slice(prefix.length));
}

export function sidebarWidthStyle(width: number): string {
    return `min(${String(width)}px, 50vw)`;
}

export function storeSidebarWidth(width: number): void {
    writeSidebarCookie(SIDEBAR_WIDTH_COOKIE, String(width), ONE_YEAR_SECONDS);
}
