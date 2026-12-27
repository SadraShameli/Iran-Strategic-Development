import { describe, expect, it } from 'vitest';

import robots from '~/app/robots';
import sitemap from '~/app/sitemap';
import { env } from '~/env';
import { isPrivatePath } from '~/lib/access/privateRoutes';
import { splitLocale } from '~/lib/i18n/localePath';

const inSite = (path: string) => new URL(path, env.BETTER_AUTH_URL).href;

describe('what search engines are told', () => {
    it('is to leave the pages behind the login alone, in the words of every language', () => {
        const { rules, sitemap: address } = robots();
        const closed = [rules].flat().flatMap(({ disallow = [] }) => disallow);

        expect(closed).toEqual(
            expect.arrayContaining([
                '/api/',
                '/book',
                '/en/book',
                '/nl/boek',
                '/nl/overzicht',
            ]),
        );
        expect(closed).not.toContain('/nl/book');
        expect(closed).not.toContain('/login');
        expect(address).toBe(inSite('/sitemap.xml'));
    });

    it('is every public page in every language, and no other', () => {
        const pages = sitemap();

        expect(pages.map(({ url }) => url).toSorted()).toEqual(
            ['', '/en', '/nl']
                .flatMap((language) => [
                    language || '/',
                    `${language}/contact`,
                    `${language}/privacy`,
                ])
                .map(inSite)
                .toSorted(),
        );
        for (const { alternates, url } of pages) {
            expect(Object.values(alternates?.languages ?? {})).toContain(url);
            const { pathname } = splitLocale(new URL(url).pathname);
            expect(isPrivatePath(pathname)).toBe(false);
        }
    });
});
