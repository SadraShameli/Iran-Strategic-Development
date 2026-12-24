import { describe, expect, it } from 'vitest';

import {
    DashboardRoute,
    navigationFor,
    routeTitle,
} from '~/components/dashboard/navigation';

describe('navigationFor', () => {
    it('offers the editor only in the live preview', () => {
        expect(navigationFor(true).map(({ href }) => href)).toEqual([
            DashboardRoute.Overview,
            DashboardRoute.Book,
            DashboardRoute.Editor,
            DashboardRoute.Research,
            DashboardRoute.Search,
        ]);
        expect(navigationFor(false).map(({ href }) => href)).not.toContain(
            DashboardRoute.Editor,
        );
    });

    it('titles the overview at its own address, and the book elsewhere', () => {
        expect(routeTitle('/dashboard')).toBe('navigation.overview');
        expect(routeTitle('/book')).toBe('navigation.book');
    });

    it('titles the editor and research pages', () => {
        expect(routeTitle('/edit')).toBe('navigation.editor');
        expect(routeTitle('/research')).toBe('navigation.research');
    });
});
