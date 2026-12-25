import { describe, expect, it } from 'vitest';

import {
    DashboardRoute,
    isKnownAddress,
    NAVIGATION,
    routeTitle,
} from '~/components/dashboard/navigation';

describe('the pages of the workspace', () => {
    it('are always offered in the same order', () => {
        expect(NAVIGATION.map(({ href }) => href)).toEqual([
            DashboardRoute.Overview,
            DashboardRoute.Book,
            DashboardRoute.Editor,
            DashboardRoute.Research,
            DashboardRoute.Search,
        ]);
    });

    it('titles the overview at its own address, and the book elsewhere', () => {
        expect(routeTitle('/dashboard')).toBe('navigation.overview');
        expect(routeTitle('/book')).toBe('navigation.book');
    });

    it('knows only the addresses that have a page', () => {
        expect(
            [
                '/dashboard',
                '/book',
                '/book/x',
                '/dashboard/foo',
                '/nope',
            ].filter(isKnownAddress),
        ).toEqual(['/dashboard', '/book']);
    });

    it('titles the editor and research pages', () => {
        expect(routeTitle('/edit')).toBe('navigation.editor');
        expect(routeTitle('/research')).toBe('navigation.research');
    });
});
