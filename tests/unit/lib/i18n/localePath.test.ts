import { describe, expect, it } from 'vitest';

import { directionOf, Locale, TextDirection } from '~/lib/i18n/Locale';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

describe('localized paths', () => {
    it.each([
        ['/', Locale.Persian, '/'],
        ['/', Locale.English, '/en'],
        ['/book', Locale.Persian, '/book'],
        ['/book', Locale.English, '/en/book'],
        ['/', Locale.Dutch, '/nl'],
        ['/book', Locale.Dutch, '/nl/book'],
    ])('puts %s in %s at %s and reads it back', (pathname, locale, path) => {
        expect(localizedPath(pathname, locale)).toBe(path);
        expect(splitLocale(path)).toEqual({ locale, pathname });
    });

    it('does not mistake a page name for a language', () => {
        expect(splitLocale('/entries')).toEqual({
            locale: Locale.Persian,
            pathname: '/entries',
        });
    });

    it('reads a language in capital letters', () => {
        expect(splitLocale('/NL/contact')).toEqual({
            locale: Locale.Dutch,
            pathname: '/contact',
        });
    });

    it('reads the explicit Persian prefix too', () => {
        expect(splitLocale('/fa/book')).toEqual({
            locale: Locale.Persian,
            pathname: '/book',
        });
    });
});

describe('text direction', () => {
    it('is right to left only for Persian', () => {
        expect(directionOf(Locale.Persian)).toBe(TextDirection.RightToLeft);
        expect(directionOf(Locale.Dutch)).toBe(TextDirection.LeftToRight);
        expect(directionOf(Locale.English)).toBe(TextDirection.LeftToRight);
    });
});
