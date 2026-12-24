import { describe, expect, it } from 'vitest';

import { Locale } from '~/lib/i18n/Locale';
import { languageUrl } from '~/lib/i18n/switchLanguage';

describe('switching the language', () => {
    it('stays on the same page, query and place', () => {
        const persian = { hash: '#top', pathname: '/book', search: '?page=3' };
        const english = { ...persian, pathname: '/en/book' };
        expect(languageUrl(persian, Locale.English)).toBe(
            '/en/book?page=3#top',
        );
        expect(languageUrl(english, Locale.Persian)).toBe('/book?page=3#top');
    });

    it('goes between the two front pages', () => {
        const front = { hash: '', pathname: '/', search: '' };
        expect(languageUrl(front, Locale.English)).toBe('/en');
        expect(languageUrl({ ...front, pathname: '/en' }, Locale.Persian)).toBe(
            '/',
        );
    });
});
