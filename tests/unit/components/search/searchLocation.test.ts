import { describe, expect, it } from 'vitest';

import {
    hitScope,
    parseScopeValue,
    parseSearchParams,
    resultHref,
    scopeValue,
    searchHref,
} from '~/components/search/searchLocation';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind, EntryKind } from '~/lib/book/snapshot';

describe('parseSearchParams', () => {
    it('reads the query, mode, kind and a chapter scope', () => {
        expect(
            parseSearchParams(
                new URLSearchParams('q=باغچه&mode=exact&chapter=۷&kind=quote'),
            ),
        ).toEqual({
            kind: BlockKind.Quote,
            mode: MatchMode.Exact,
            query: 'باغچه',
            scope: { kind: EntryKind.Chapter, number: 7 },
        });
    });

    it('reads chapter zero and a note scope', () => {
        expect(
            parseSearchParams(new URLSearchParams('chapter=0')).scope,
        ).toEqual({
            kind: EntryKind.Chapter,
            number: 0,
        });
        expect(parseSearchParams(new URLSearchParams('note=1')).scope).toEqual({
            kind: EntryKind.Note,
            number: 1,
        });
    });

    it('falls back to defaults for missing or unknown values', () => {
        expect(
            parseSearchParams(
                new URLSearchParams('mode=fuzzy&kind=image&chapter=x&note=0'),
            ),
        ).toEqual({
            kind: null,
            mode: MatchMode.Substring,
            query: '',
            scope: null,
        });
    });
});

describe('searchHref', () => {
    it('keeps the URL short by leaving defaults out', () => {
        expect(searchHref({ query: 'شهر' })).toBe(
            `/search?q=${encodeURIComponent('شهر')}`,
        );
        expect(
            searchHref({
                kind: BlockKind.Heading,
                mode: MatchMode.WholeWord,
                query: 'شهر',
                scope: { kind: EntryKind.Chapter, number: 0 },
            }),
        ).toBe(
            `/search?q=${encodeURIComponent('شهر')}&mode=whole-word&chapter=0&kind=heading`,
        );
        expect(searchHref({ scope: { kind: EntryKind.Note, number: 1 } })).toBe(
            '/search?note=1',
        );
        expect(searchHref({ query: '  ' })).toBe('/search');
    });
});

describe('scope values', () => {
    it('round-trip a chapter or a note through a select value', () => {
        const zero = { kind: EntryKind.Chapter, number: 0 } as const;
        const note = { kind: EntryKind.Note, number: 1 } as const;

        expect(parseScopeValue(scopeValue(zero))).toEqual(zero);
        expect(parseScopeValue(scopeValue(note))).toEqual(note);
    });

    it.each(['all', '', 'part:1', 'chapter:x', 'note:0'])(
        'reads %j as the whole book',
        (value) => {
            expect(parseScopeValue(value)).toBeNull();
        },
    );
});

describe('hitScope', () => {
    it('names the chapter, including chapter zero, or the note of a hit', () => {
        expect(hitScope({ chapter: 0, note: null })).toEqual({
            kind: EntryKind.Chapter,
            number: 0,
        });
        expect(hitScope({ chapter: null, note: 2 })).toEqual({
            kind: EntryKind.Note,
            number: 2,
        });
        expect(hitScope({ chapter: null, note: null })).toBeNull();
    });
});

describe('resultHref', () => {
    it('opens the first page of the hit with the query to highlight', () => {
        expect(
            resultHref(
                { pages: { end: 38, start: 37 } },
                'شهر',
                MatchMode.Substring,
            ),
        ).toBe(`/book?page=37&q=${encodeURIComponent('شهر')}`);
        expect(
            resultHref(
                { pages: { end: 37, start: 37 } },
                'شهر',
                MatchMode.Exact,
            ),
        ).toBe(`/book?page=37&q=${encodeURIComponent('شهر')}&mode=exact`);
    });
});
