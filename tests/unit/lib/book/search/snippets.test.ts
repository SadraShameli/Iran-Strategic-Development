import { describe, expect, it } from 'vitest';

import {
    matchRanges,
    mergeRanges,
    snippetSegments,
    snippetWindow,
    widenToWords,
} from '~/lib/book/search/snippets';

describe('matchRanges', () => {
    it('lists where an expression matches, in order', () => {
        expect(matchRanges(/موز/gu, 'آموزش و بازآموزی')).toEqual([
            { end: 4, start: 1 },
            { end: 15, start: 12 },
        ]);
    });
});

describe('widenToWords and mergeRanges', () => {
    it('grow a range to whole words and join the ranges that touch', () => {
        const text = 'ایران ایران';

        expect(widenToWords(text, { end: 2, start: 1 })).toEqual({
            end: 5,
            start: 0,
        });
        expect(
            mergeRanges([
                { end: 11, start: 6 },
                { end: 5, start: 0 },
                { end: 4, start: 3 },
            ]),
        ).toEqual([
            { end: 5, start: 0 },
            { end: 11, start: 6 },
        ]);
    });
});

describe('snippetWindow', () => {
    it('opens the window a little before the match and ends it between words', () => {
        const words = Array.from({ length: 80 }, (_, index) => `واژه${index}`);
        const text = words.join(' ');
        const start = text.indexOf('واژه40');

        const window = snippetWindow(
            text,
            { end: start + 6, start },
            { contextBefore: 20, length: 50 },
        );

        expect(text.charAt(window.start - 1)).toBe(' ');
        expect(text.charAt(window.end)).toBe(' ');
        expect(window.start).toBeLessThan(start);
        expect(window.end - window.start).toBeLessThanOrEqual(60);
    });
});

describe('snippetSegments', () => {
    it('marks whole words around the first match on one line, with ellipses where text was cut', () => {
        const text = `${'پیش '.repeat(30)}نظام آموزشی\nایران${' پس'.repeat(80)}`;

        const segments = snippetSegments(text, [
            { end: text.indexOf('آموزش') + 5, start: text.indexOf('آموزش') },
        ]);

        expect(segments.at(0)?.text.startsWith('…')).toBe(true);
        expect(segments.filter((segment) => segment.match)).toEqual([
            { match: true, text: 'آموزشی' },
        ]);
        expect(segments.map((segment) => segment.text).join('')).not.toContain(
            '\n',
        );
        expect(segments.at(-1)?.text.endsWith('…')).toBe(true);
    });

    it('gives the plain text when nothing matched', () => {
        expect(snippetSegments('یک  دو', [])).toEqual([
            { match: false, text: 'یک دو' },
        ]);
    });
});
