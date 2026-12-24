import { describe, expect, it } from 'vitest';

import {
    exportFileName,
    PageRange,
    parseChapterNumber,
    parsePageNumber,
    parsePageRange,
    resolveSelector,
    SelectorKind,
} from '~/lib/book/selector';

const BOOK = {
    chapterNumbers: () => [1, 2, 6, 7],
    chapterPages: (chapter: number) =>
        chapter === 7
            ? new PageRange(40, 77)
            : chapter === 1
              ? new PageRange(5, 5)
              : null,
    noteNumbers: () => [1, 2],
    notePages: (note: number) => (note === 1 ? new PageRange(30, 34) : null),
    pageCount: 214,
};

const WITHOUT_NOTES = { ...BOOK, noteNumbers: () => [], notePages: () => null };

describe('parsePageNumber', () => {
    it.each([
        ['7', 7],
        ['۷', 7],
        ['٧', 7],
        [' ۱۲ ', 12],
        ['214', 214],
    ])('reads %j as %i', (text, expected) => {
        expect(parsePageNumber(text)).toBe(expected);
    });

    it.each(['0', '-1', '7a', '', '1.5', '۰'])('rejects %j', (text) => {
        expect(parsePageNumber(text)).toBeNull();
    });
});

describe('parseChapterNumber', () => {
    it.each([
        ['0', 0],
        ['۰', 0],
        ['٠', 0],
        ['۷', 7],
        [' 39 ', 39],
    ])('reads %j as %i, chapter zero included', (text, expected) => {
        expect(parseChapterNumber(text)).toBe(expected);
    });

    it.each(['-1', '7a', '', '1.5', 'هفت'])('rejects %j', (text) => {
        expect(parseChapterNumber(text)).toBeNull();
    });
});

describe('parsePageRange', () => {
    it.each([
        ['37-58', 37, 58],
        ['۳۷–۵۸', 37, 58],
        ['37 - 58', 37, 58],
        ['۳۷', 37, 37],
        ['12-12', 12, 12],
    ])('reads %j', (text, start, end) => {
        expect(parsePageRange(text)).toEqual(new PageRange(start, end));
    });

    it.each(['58-37', 'a-b', '1-', '-3', '0-4', ''])('rejects %j', (text) => {
        expect(parsePageRange(text)).toBeNull();
    });
});

describe('PageRange', () => {
    it('describes itself in the form Typst expects', () => {
        expect(new PageRange(37, 58).toString()).toBe('37-58');
        expect(new PageRange(12, 12).toString()).toBe('12');
        expect(new PageRange(37, 58).length).toBe(22);
    });

    it('knows which pages it contains', () => {
        const range = new PageRange(37, 58);

        expect(range.contains(37)).toBe(true);
        expect(range.contains(58)).toBe(true);
        expect(range.contains(59)).toBe(false);
    });

    it.each([
        [0, 3],
        [5, 4],
        [1.5, 3],
    ])('rejects %s to %s', (start, end) => {
        expect(() => new PageRange(start, end)).toThrow(RangeError);
    });
});

describe('resolveSelector for notes', () => {
    it('gives the pages of a note', () => {
        expect(
            resolveSelector({ kind: SelectorKind.Note, note: 1 }, BOOK),
        ).toEqual(new PageRange(30, 34));
    });

    it('lists the notes the book has when one does not exist', () => {
        expect(() =>
            resolveSelector({ kind: SelectorKind.Note, note: 3 }, BOOK),
        ).toThrow('There is no note 3; the book has notes 1 and 2.');
        expect(() =>
            resolveSelector(
                { kind: SelectorKind.Note, note: 1 },
                WITHOUT_NOTES,
            ),
        ).toThrow('There is no note 1; the book has no notes.');
    });
});

describe('resolveSelector', () => {
    it('turns a chapter, a page or a page range into book pages', () => {
        expect(
            resolveSelector({ chapter: 7, kind: SelectorKind.Chapter }, BOOK),
        ).toEqual(new PageRange(40, 77));
        expect(
            resolveSelector(
                { kind: SelectorKind.Pages, range: new PageRange(37, 58) },
                BOOK,
            ),
        ).toEqual(new PageRange(37, 58));
    });

    it('lists long runs of chapters as a range', () => {
        const book = {
            ...BOOK,
            chapterNumbers: () =>
                Array.from({ length: 40 }, (_, index) => index),
        };

        expect(() =>
            resolveSelector({ chapter: 40, kind: SelectorKind.Chapter }, book),
        ).toThrow('There is no chapter 40; the book has chapters 0–39.');
    });

    it('explains a chapter or a page that does not exist', () => {
        expect(() =>
            resolveSelector({ chapter: 12, kind: SelectorKind.Chapter }, BOOK),
        ).toThrow(
            'There is no chapter 12; the book has chapters 1, 2, 6 and 7.',
        );
        expect(() =>
            resolveSelector(
                { kind: SelectorKind.Pages, range: new PageRange(215, 215) },
                BOOK,
            ),
        ).toThrow('Page 215 does not exist; the book has 214 pages.');
        expect(() =>
            resolveSelector(
                { kind: SelectorKind.Pages, range: new PageRange(200, 300) },
                BOOK,
            ),
        ).toThrow('Page 300 does not exist; the book has 214 pages.');
    });
});

describe('exportFileName', () => {
    it('names a partial export after what it contains', () => {
        expect(exportFileName({ chapter: 7, kind: SelectorKind.Chapter })).toBe(
            'book-ch07.pdf',
        );
        expect(exportFileName({ chapter: 0, kind: SelectorKind.Chapter })).toBe(
            'book-ch00.pdf',
        );
        expect(exportFileName({ kind: SelectorKind.Note, note: 1 })).toBe(
            'book-note-01.pdf',
        );
        expect(
            exportFileName({
                kind: SelectorKind.Pages,
                range: new PageRange(37, 37),
            }),
        ).toBe('book-p37.pdf');
        expect(
            exportFileName({
                kind: SelectorKind.Pages,
                range: new PageRange(37, 58),
            }),
        ).toBe('book-p37-58.pdf');
    });
});
