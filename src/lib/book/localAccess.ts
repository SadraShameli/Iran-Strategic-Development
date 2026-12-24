export interface ApiRequest {
    readonly host: null | string;
    readonly isDevelopment: boolean;
    readonly site: null | string;
    readonly url: string;
}

export const READ_REFUSAL = 'Only the dashboard itself can read the book.';

const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', '[::1]', 'localhost']);
const OWN_FETCH_SITES = new Set(['none', 'same-origin']);

export function isOwnOrigin(
    origin: string,
    host: null | string,
    url: string,
): boolean {
    const own = loopbackHostOf(host, url);
    const from = urlOf(origin);
    return own !== null && from?.host === own.host;
}

export function isOwnSite(site: null | string): boolean {
    return site === null || OWN_FETCH_SITES.has(site.trim().toLowerCase());
}

export function isRefusedRead({
    host,
    isDevelopment,
    site,
    url,
}: ApiRequest): boolean {
    return (
        isDevelopment &&
        (loopbackHostOf(host, url) === null || !isOwnSite(site))
    );
}

function loopbackHostOf(host: null | string, url: string): null | URL {
    const own = urlOf(host === null ? url : `http://${host}`);
    return own !== null && LOOPBACK_HOSTNAMES.has(own.hostname) ? own : null;
}

function urlOf(text: string): null | URL {
    return URL.canParse(text) ? new URL(text) : null;
}
