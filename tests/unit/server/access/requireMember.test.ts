import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { REQUESTED_ADDRESS_HEADER } from '~/lib/access/privateRoutes';
import { Locale } from '~/lib/i18n/Locale';

const request = vi.hoisted(() => ({
    headers: new Headers(),
    locale: 'fa',
}));

vi.mock('next/headers', () => ({
    headers: () => Promise.resolve(request.headers),
}));
vi.mock('next-intl/server', () => ({
    getLocale: () => Promise.resolve(request.locale),
}));

vi.resetModules();
const [{ requireMember }, { getSession, SIGNED_IN }] = await Promise.all([
    import('~/server/access/requireMember'),
    import('~tests/stubs/betterAuth'),
]);

afterAll(() => {
    vi.resetModules();
});

async function loginAddress(): Promise<string> {
    try {
        await requireMember();
    } catch (error) {
        const digest: unknown = Reflect.get(new Object(error), 'digest');
        return String(digest).split(';', 3)[2] ?? '';
    }
    return '';
}

beforeEach(() => {
    getSession.mockResolvedValue(null);
});

afterEach(() => {
    getSession.mockResolvedValue(SIGNED_IN);
    request.locale = Locale.Persian;
});

describe('a cookie that is no longer valid', () => {
    it.each([
        [
            Locale.Persian,
            '/research?doc=rc/p18',
            '/login?next=%2Fresearch%3Fdoc%3Drc%2Fp18',
        ],
        [
            Locale.English,
            '/en/book?page=3',
            '/en/login?next=%2Fen%2Fbook%3Fpage%3D3',
        ],
        [
            Locale.Dutch,
            '/nl/bewerken',
            '/nl/inloggen?next=%2Fnl%2Fbewerken',
        ],
    ])(
        'leads to the login in %s and remembers %s',
        async (locale, address, login) => {
            request.locale = locale;
            request.headers = new Headers({
                [REQUESTED_ADDRESS_HEADER]: address,
            });

            await expect(loginAddress()).resolves.toBe(login);
        },
    );

    it('leads to the plain login when the address is unknown', async () => {
        request.headers = new Headers();

        await expect(loginAddress()).resolves.toBe('/login');
    });
});
