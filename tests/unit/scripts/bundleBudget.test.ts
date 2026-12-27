import { describe, expect, it } from 'vitest';

import { budgetOf, bundleProblems } from '../../../scripts/bundleBudget';

function page(route: string, kilobytes: number, source = '') {
    return { kilobytes, route, source: [source] };
}

describe('the budget of a page', () => {
    it('is kept by a page that stays below it', () => {
        expect(
            bundleProblems([page('/login', 120)], { '/login': 125 }),
        ).toEqual([]);
    });

    it('names a page that grew, one without a budget and a budget without a page', () => {
        expect(
            bundleProblems([page('/login', 130.4), page('/new', 1)], {
                '/login': 125,
                '/old': 5,
            }),
        ).toEqual([
            '/login loads 130.4 kB, over its 125 kB',
            '/new has no budget in bundle-budgets.json',
            '/old has a budget and no longer exists',
        ]);
    });

    it('keeps the code of the workspace out of a public page, however small it is', () => {
        const source = 'fetch("/api/book/snapshot")';

        expect(
            bundleProblems([page('/contact', 1, source)], { '/contact': 9 }),
        ).toEqual(['/contact is public and loads the workspace']);
        expect(
            bundleProblems([page('/book', 1, source)], { '/book': 9 }),
        ).toEqual([]);
    });

    it('is shared by the pages of all sections that do not exist', () => {
        expect(budgetOf('/book/[...missing]')).toBe(
            budgetOf('/edit/[...missing]'),
        );
        expect(budgetOf('/[...missing]')).toBe('/[...missing]');
    });
});
