import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import {
    editHref,
    entryOfFile,
    pageEditTarget,
    pageOfLine,
    parseEditRequest,
} from '~/lib/book/editing/editTargets';
import { EntryKind } from '~/lib/book/snapshot';

const snapshot = sampleSnapshot();
const VISION = 'content/book/part-2/vision.md';
const METHOD = 'content/book/part-1/method-note.md';

describe('editHref', () => {
    it('opens a file, optionally at a line', () => {
        expect(editHref(VISION)).toBe(
            `/edit?file=${encodeURIComponent(VISION)}`,
        );
        expect(editHref(VISION, 12)).toBe(
            `/edit?file=${encodeURIComponent(VISION)}&line=12`,
        );
    });
});

describe('parseEditRequest', () => {
    it('reads the file and a line in any digits', () => {
        expect(
            parseEditRequest(new URLSearchParams(`file=${VISION}&line=۱۲`)),
        ).toEqual({ file: VISION, line: 12 });
    });

    it('ignores a missing file and an unusable line', () => {
        expect(parseEditRequest(new URLSearchParams('line=0'))).toEqual({
            file: null,
            line: null,
        });
        expect(
            parseEditRequest(new URLSearchParams(`file=${VISION}&line=x`)),
        ).toEqual({ file: VISION, line: null });
    });
});

describe('pageEditTarget', () => {
    it('opens the chapter file at the first block on the page', () => {
        expect(pageEditTarget(snapshot, 13)).toEqual({ file: VISION, line: 3 });
        expect(pageEditTarget(snapshot, 12)).toEqual({ file: VISION, line: 1 });
    });

    it('opens a note at its block', () => {
        expect(pageEditTarget(snapshot, 11)).toEqual({ file: METHOD, line: 2 });
    });

    it('falls back to the top of the chapter that holds the page', () => {
        expect(pageEditTarget(snapshot, 30)).toEqual({ file: VISION, line: 1 });
    });

    it('has nothing to edit on a planned chapter or an unknown page', () => {
        expect(pageEditTarget(snapshot, 45)).toBeNull();
        expect(pageEditTarget(snapshot, 999)).toBeNull();
    });
});

describe('pageOfLine', () => {
    it('finds the page of the block a line belongs to', () => {
        expect(pageOfLine(snapshot, VISION, 1)).toBe(12);
        expect(pageOfLine(snapshot, VISION, 7)).toBe(12);
        expect(pageOfLine(snapshot, METHOD, 5)).toBe(11);
    });

    it('opens an unbuilt file at nothing', () => {
        expect(pageOfLine(snapshot, 'content/book/new.md', 1)).toBeNull();
    });
});

describe('entryOfFile', () => {
    it('names the chapter or note written in a file', () => {
        expect(entryOfFile(snapshot, VISION)).toMatchObject({
            kind: EntryKind.Chapter,
            number: 6,
        });
        expect(entryOfFile(snapshot, METHOD)).toMatchObject({
            kind: EntryKind.Note,
            number: 1,
        });
        expect(entryOfFile(snapshot, 'content/book/book.yml')).toBeNull();
    });
});
