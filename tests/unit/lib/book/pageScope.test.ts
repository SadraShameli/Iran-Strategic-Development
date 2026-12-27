import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { Outline } from '~/lib/book/outline';
import { isPageScope, PageScope, scopedPages } from '~/lib/book/pageScope';

const snapshot = sampleSnapshot();
const outline = Outline.fromSnapshot(snapshot);
const { pageCount } = snapshot.book;

describe('scopedPages', () => {
    it('keeps every page when the scope is off', () => {
        expect(
            scopedPages(outline.locate(31), PageScope.All, pageCount),
        ).toEqual({ end: pageCount, start: 1 });
    });

    it('keeps the pages of the chapter that holds the page', () => {
        const location = outline.locate(45);

        expect(scopedPages(location, PageScope.Chapter, pageCount)).toEqual(
            location.chapter?.pages,
        );
    });

    it('keeps the chapter even when the page has no section', () => {
        const location = outline.locate(45);

        expect(
            scopedPages(
                { ...location, section: null },
                PageScope.Chapter,
                pageCount,
            ),
        ).toEqual(location.chapter?.pages);
    });

    it('falls back to the whole book outside any chapter', () => {
        expect(scopedPages(null, PageScope.Chapter, pageCount)).toEqual({
            end: pageCount,
            start: 1,
        });
    });
});

describe('isPageScope', () => {
    it('accepts only the whole book and the chapter', () => {
        expect(isPageScope('all')).toBe(true);
        expect(isPageScope('chapter')).toBe(true);
        expect(isPageScope('section')).toBe(false);
        expect(isPageScope('page')).toBe(false);
    });
});
