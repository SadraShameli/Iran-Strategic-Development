import { describe, expect, it } from 'vitest';

import { DUTCH_WORDS } from '~/lib/i18n/addressWords';
import { directionOf, Locale, TextDirection } from '~/lib/i18n/Locale';
import {
    hasOwnWords,
    localizedPath,
    splitLocale,
} from '~/lib/i18n/localePath';

describe('localized paths', () => {
    it.each([
        ['/', Locale.Persian, '/'],
        ['/', Locale.English, '/en'],
        ['/book', Locale.Persian, '/book'],
        ['/book', Locale.English, '/en/book'],
        ['/', Locale.Dutch, '/nl'],
        ['/book', Locale.Dutch, '/nl/boek'],
        ['/contact', Locale.Dutch, '/nl/contact'],
        ['/research/old', Locale.Dutch, '/nl/onderzoek/old'],
    ])('puts %s in %s at %s and reads it back', (pathname, locale, path) => {
        expect(localizedPath(pathname, locale)).toBe(path);
        expect(splitLocale(path)).toEqual({ locale, pathname });
    });

    it.each([
        ['/#plan', '/nl#plan'],
        ['/?q=1', '/nl?q=1'],
        ['/search?q=book', '/nl/zoeken?q=book'],
        ['/books', '/nl/books'],
    ])('translates only the first word: %s', (pathname, path) => {
        expect(localizedPath(pathname, Locale.Dutch)).toBe(path);
    });

    it.each([
        ['/nl/boek', true],
        ['/nl/contact', true],
        ['/nl', true],
        ['/en/book', true],
        ['/book', true],
        ['/nl/book', false],
        ['/nl/login', false],
    ])('knows an address that mixes languages: %s', (path, isOwn) => {
        expect(hasOwnWords(path)).toBe(isOwn);
    });

    it('has one page behind every Dutch word', () => {
        expect(new Set(DUTCH_WORDS.values()).size).toBe(DUTCH_WORDS.size);
        for (const dutch of DUTCH_WORDS.values()) {
            expect(DUTCH_WORDS.has(dutch), dutch).toBe(false);
        }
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
