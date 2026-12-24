import { describe, expect, it } from 'vitest';

import {
    isPrivatePath,
    loginRedirect,
    safeNextPath,
} from '~/lib/access/privateRoutes';

describe('private paths', () => {
    it.each(['/book', '/dashboard', '/edit', '/research', '/search'])(
        'keeps %s behind the login',
        (path) => {
            expect(isPrivatePath(path)).toBe(true);
            expect(isPrivatePath(`${path}/deeper`)).toBe(true);
        },
    );

    it.each(['/', '/login', '/books', '/dashboards'])(
        'leaves %s open',
        (path) => {
            expect(isPrivatePath(path)).toBe(false);
        },
    );
});

describe('the login redirect', () => {
    it('keeps the language and remembers the page', () => {
        expect(loginRedirect('/en/book', '?page=3')).toBe(
            '/en/login?next=%2Fen%2Fbook%3Fpage%3D3',
        );
        expect(loginRedirect('/book', '')).toBe('/login?next=%2Fbook');
    });
});

describe('the page to open after the login', () => {
    it.each([
        ['/book?page=3', '/book?page=3'],
        ['/en/research', '/en/research'],
    ])('accepts %s', (next, expected) => {
        expect(safeNextPath(next, '/dashboard')).toBe(expected);
    });

    it.each([
        null,
        '',
        'https://evil.example/book',
        '//evil.example/book',
        String.raw`/\evil.example/book`,
        '/\t/evil.example/book',
        'javascript:alert(1)',
        '/login',
        '/',
    ])('falls back from %j', (next) => {
        expect(safeNextPath(next, '/dashboard')).toBe('/dashboard');
    });
});
