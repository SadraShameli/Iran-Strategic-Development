import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import {
    bookHref,
    chapterSteps,
    isUnknownPlace,
    pageHref,
    parseBookRequest,
    parsePageInput,
    pdfUrl,
    plainPageHref,
    resolveRequestedPage,
    scopeHref,
    startPage,
} from '~/components/book/bookLocation';
import { bookLeaves, bookStructure } from '~/lib/book/editing/bookStructure';
import { EntryKind } from '~/lib/book/snapshot';

const snapshot = sampleSnapshot();
const leaves = bookLeaves(bookStructure(snapshot));

function startFrom(query: string, remembered: null | number) {
    return startPage(
        parseBookRequest(new URLSearchParams(query)),
        snapshot,
        remembered,
    );
}

describe('isUnknownPlace', () => {
    it.each(['page=9999', 'page=0', 'page=abc', 'chapter=99', 'note=99'])(
        'notices that %s is not in the book',
        (query) => {
            expect(isUnknownPlace(new URLSearchParams(query), snapshot)).toBe(
                true,
            );
        },
    );

    it.each(['', 'page=', 'page=1', 'page=۲', 'chapter=0', 'note=1', 'q=abc'])(
        'accepts %j',
        (query) => {
            expect(isUnknownPlace(new URLSearchParams(query), snapshot)).toBe(
                false,
            );
        },
    );
});

describe('parseBookRequest', () => {
    it('reads page, chapter, note, query and mode', () => {
        expect(
            parseBookRequest(
                new URLSearchParams(
                    'page=37&chapter=7&note=1&q=%20باغچه%20&mode=exact',
                ),
            ),
        ).toEqual({
            chapter: 7,
            mode: 'exact',
            note: 1,
            page: 37,
            query: 'باغچه',
        });
    });

    it('accepts chapter zero and Persian or Arabic digits', () => {
        expect(
            parseBookRequest(new URLSearchParams('page=۳۷&chapter=٠')),
        ).toMatchObject({ chapter: 0, page: 37 });
    });

    it.each(['0', '-3', 'abc', '3.5', '', '12abc'])(
        'ignores the invalid page %j',
        (page) => {
            expect(
                parseBookRequest(new URLSearchParams({ page })).page,
            ).toBeNull();
        },
    );

    it('rejects note zero and a negative chapter', () => {
        expect(
            parseBookRequest(new URLSearchParams('note=0&chapter=-1')),
        ).toMatchObject({ chapter: null, note: null });
    });

    it('treats a blank query as no query', () => {
        expect(
            parseBookRequest(new URLSearchParams('q=%20%20')).query,
        ).toBeNull();
    });
});

describe('bookHref', () => {
    it('builds a deep link with only the given parts', () => {
        expect(bookHref({ page: 37, query: 'پشت‌بام' })).toBe(
            `/book?page=37&q=${encodeURIComponent('پشت‌بام')}`,
        );
        expect(bookHref({ chapter: 0 })).toBe('/book?chapter=0');
        expect(bookHref({ note: 1 })).toBe('/book?note=1');
        expect(bookHref({})).toBe('/book');
    });

    it('round-trips through parseBookRequest', () => {
        const href = bookHref({
            mode: 'whole-word',
            page: 12,
            query: 'شهر',
        });
        const params = new URL(href, 'http://localhost').searchParams;

        expect(parseBookRequest(params)).toEqual({
            chapter: null,
            mode: 'whole-word',
            note: null,
            page: 12,
            query: 'شهر',
        });
    });

    it('links a chapter or a note by scope', () => {
        expect(scopeHref({ kind: EntryKind.Chapter, number: 0 })).toBe(
            '/book?chapter=0',
        );
        expect(scopeHref({ kind: EntryKind.Note, number: 1 })).toBe(
            '/book?note=1',
        );
    });
});

describe('resolveRequestedPage', () => {
    const none = { chapter: null, note: null, page: null };

    it('prefers an explicit page and clamps it to the book', () => {
        expect(
            resolveRequestedPage({ ...none, chapter: 6, page: 20 }, snapshot),
        ).toBe(20);
        expect(resolveRequestedPage({ ...none, page: 900 }, snapshot)).toBe(60);
    });

    it('opens a chapter, including chapter zero, at its first page', () => {
        expect(resolveRequestedPage({ ...none, chapter: 6 }, snapshot)).toBe(
            12,
        );
        expect(resolveRequestedPage({ ...none, chapter: 0 }, snapshot)).toBe(1);
    });

    it('opens a note at its first page', () => {
        expect(resolveRequestedPage({ ...none, note: 1 }, snapshot)).toBe(11);
    });

    it('returns null for something unknown or no request at all', () => {
        expect(
            resolveRequestedPage({ ...none, chapter: 99 }, snapshot),
        ).toBeNull();
        expect(resolveRequestedPage({ ...none, note: 4 }, snapshot)).toBeNull();
        expect(resolveRequestedPage(none, snapshot)).toBeNull();
    });
});

describe('startPage', () => {
    it('resumes the page this browser read last when the link names no place', () => {
        expect(startFrom('', 17)).toBe(17);
        expect(startFrom('', 999)).toBe(60);
        expect(startFrom('', null)).toBeNull();
    });

    it('follows the link when it names a place or a search', () => {
        expect(startFrom('page=3', 17)).toBe(3);
        expect(startFrom('note=1', 17)).toBe(11);
        expect(startFrom('q=شهر', 17)).toBeNull();
    });
});

describe('chapterSteps', () => {
    it('steps through chapters and notes in reading order', () => {
        expect(chapterSteps(leaves, 5)).toEqual({ next: 11, previous: 3 });
        expect(chapterSteps(leaves, 12)).toEqual({ next: 41, previous: 11 });
        expect(chapterSteps(leaves, 30)).toEqual({ next: 41, previous: 12 });
    });

    it('stops at the first and last unit', () => {
        expect(chapterSteps(leaves, 1)).toEqual({ next: 3, previous: null });
        expect(chapterSteps(leaves, 60)).toEqual({ next: null, previous: 41 });
    });
});

describe('parsePageInput', () => {
    it('accepts a page within the book in any digit script', () => {
        expect(parsePageInput('37', 60)).toBe(37);
        expect(parsePageInput(' ۴۲ ', 60)).toBe(42);
    });

    it('rejects pages outside the book and non-numbers', () => {
        expect(parsePageInput('0', 60)).toBeNull();
        expect(parsePageInput('61', 60)).toBeNull();
        expect(parsePageInput('x', 60)).toBeNull();
    });
});

describe('pdfUrl', () => {
    it('points at the immutable PDF route', () => {
        expect(pdfUrl('a'.repeat(64))).toBe(`/api/book/pdf/${'a'.repeat(64)}`);
    });
});

describe('pageHref', () => {
    it('points the address at a page and keeps the search highlight', () => {
        expect(
            pageHref('http://localhost:3000/book?page=2&q=ab&mode=word', 30),
        ).toBe('/book?page=30&q=ab&mode=word');
    });

    it('drops the chapter and note the address was opened with', () => {
        expect(pageHref('http://localhost:3000/book?chapter=6', 41)).toBe(
            '/book?page=41',
        );
        expect(pageHref('http://localhost:3000/book?note=1&page=9', 11)).toBe(
            '/book?page=11',
        );
    });

    it('keeps the language of the address', () => {
        expect(pageHref('http://localhost:3000/en/book?page=2', 30)).toBe(
            '/en/book?page=30',
        );
    });
});

describe('plainPageHref', () => {
    it('drops the search highlight and keeps the language of the address', () => {
        expect(
            plainPageHref(
                'http://localhost:3000/en/book?page=2&q=ab&mode=word',
                30,
            ),
        ).toBe('/en/book?page=30');
        expect(plainPageHref('http://localhost:3000/book?q=ab', 3)).toBe(
            '/book?page=3',
        );
    });
});
