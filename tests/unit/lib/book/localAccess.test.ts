import { describe, expect, it } from 'vitest';

import {
    type ApiRequest,
    isOwnOrigin,
    isOwnSite,
    isRefusedRead,
} from '~/lib/book/localAccess';

const DASHBOARD: ApiRequest = {
    host: 'localhost:3000',
    isDevelopment: true,
    site: 'same-origin',
    url: 'http://localhost:3000/api/book/snapshot',
};

describe('isRefusedRead and the Host header', () => {
    it.each([
        'localhost:3000',
        '127.0.0.1:3000',
        '[::1]:3000',
        'LOCALHOST:3000',
        'localhost',
    ])('lets %s read', (host) => {
        expect(isRefusedRead({ ...DASHBOARD, host })).toBe(false);
    });

    it.each([
        'evil.example:3000',
        'localhost.evil.example:3000',
        '127.0.0.1.nip.io:3000',
        '192.168.1.20:3000',
        '0.0.0.0:3000',
        '[::1',
        '',
    ])('refuses %s, as a rebound domain or another computer', (host) => {
        expect(isRefusedRead({ ...DASHBOARD, host })).toBe(true);
    });

    it('takes the host from the URL when there is no Host header', () => {
        expect([
            isRefusedRead({ ...DASHBOARD, host: null }),
            isRefusedRead({
                ...DASHBOARD,
                host: null,
                url: 'https://evil.example:3000/api/book/snapshot',
            }),
        ]).toEqual([false, true]);
    });
});

describe('isRefusedRead and Sec-Fetch-Site', () => {
    it.each(['cross-site', 'same-site'])(
        'refuses a %s request, such as an image on another page',
        (site) => {
            expect(isRefusedRead({ ...DASHBOARD, site })).toBe(true);
        },
    );

    it.each([null, 'same-origin', 'none'])(
        'lets %s through: the dashboard, an address typed in, or a tool',
        (site) => {
            expect(isRefusedRead({ ...DASHBOARD, site })).toBe(false);
        },
    );
});

describe('isRefusedRead in production', () => {
    it('never refuses, so a deployed site keeps working', () => {
        expect(
            isRefusedRead({
                ...DASHBOARD,
                host: 'evil.example:3000',
                isDevelopment: false,
                site: 'cross-site',
            }),
        ).toBe(false);
    });
});

describe('isOwnSite', () => {
    it('accepts only what the page itself, the address bar or a tool sends', () => {
        expect(
            [null, 'same-origin', 'none', 'Same-Origin', 'same-site'].map(
                (site) => isOwnSite(site),
            ),
        ).toEqual([true, true, true, true, false]);
    });
});

describe('isOwnOrigin', () => {
    it('accepts the page on this computer that the request was sent to', () => {
        expect([
            isOwnOrigin(
                'http://localhost:3000',
                'localhost:3000',
                DASHBOARD.url,
            ),
            isOwnOrigin(
                'http://localhost:5173',
                'localhost:3000',
                DASHBOARD.url,
            ),
            isOwnOrigin(
                'https://evil.example:3000',
                'evil.example:3000',
                DASHBOARD.url,
            ),
            isOwnOrigin('null', 'localhost:3000', DASHBOARD.url),
        ]).toEqual([true, false, false, false]);
    });
});
