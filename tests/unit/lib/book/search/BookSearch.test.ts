import { describe, expect, it } from 'vitest';

import {
    BookSearch,
    SearchOrder,
    type SearchRequest,
} from '~/lib/book/search/BookSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind, type SnapshotBlock } from '~/lib/book/snapshot';

const VOCABULARY = [
    'آموزش',
    'پرورش',
    'دانش‌آموز',
    'معلم',
    'مدرسه',
    'کیفیت',
    'عدالت',
    'آموزشی',
    'نظام',
    'برنامه',
    'درسی',
    'توسعه',
    'ایران',
    'آینده',
    'یادگیری',
    'مهارت',
];

const BLOCKS = [
    block('c6-b1', 'پشت‌بام ایران ۱۴۵۰', { kind: BlockKind.Heading }),
    block('c6-b2', 'آموزش در ایران؛ آموزش برای همه و آموزش رایگان', {
        pages: { end: 11, start: 10 },
    }),
    block('c6-b3', 'کتاب درسی و آموزشی'),
    block('c7-b1', 'اهداف آموزش', { chapter: 7, kind: BlockKind.Heading }),
    block('c7-b2', 'آموزش و پرورش', { chapter: 7, kind: BlockKind.ListItem }),
    block('c7-b3', 'بدون واژهٔ مورد نظر', { chapter: 7 }),
];

function block(
    id: string,
    text: string,
    details: Partial<SnapshotBlock> = {},
): SnapshotBlock {
    return {
        chapter: 6,
        id,
        kind: BlockKind.Paragraph,
        line: 1,
        note: null,
        pages: { end: 10, start: 10 },
        sectionId: null,
        text,
        ...details,
    };
}

function bookOf(count: number, wordsPerBlock: number): SnapshotBlock[] {
    return Array.from({ length: count }, (_, index) =>
        block(
            `c1-b${index + 1}`,
            Array.from(
                { length: wordsPerBlock },
                (_, position) =>
                    VOCABULARY[(index * 7 + position * 13) % VOCABULARY.length],
            ).join(' '),
        ),
    );
}

const TIMED_RUNS = 10;

function fastestOf(work: () => void): number {
    const durations = Array.from({ length: TIMED_RUNS }, () => {
        const started = performance.now();
        work();
        return performance.now() - started;
    });
    return Math.min(...durations);
}

function idsOf(request: Partial<SearchRequest> & { query: string }): string[] {
    return new BookSearch(BLOCKS)
        .search({ limit: 20, mode: MatchMode.Substring, ...request })
        .hits.map((hit) => hit.blockId);
}

function pageOf(page: number): (number | string)[] {
    const result = new BookSearch(BLOCKS).search({
        limit: 3,
        mode: MatchMode.Substring,
        page,
        query: 'آموزش',
    });
    return [result.page, ...result.hits.map((hit) => hit.blockId)];
}

function snippetOf(text: string, query: string, kind = BlockKind.Paragraph) {
    const [hit] = new BookSearch([block('c1-b1', text, { kind })]).search({
        limit: 1,
        mode: MatchMode.Substring,
        query,
    }).hits;
    return hit?.snippet;
}

describe('BookSearch.search', () => {
    it('finds every block that matches, whatever the spelling', () => {
        expect(idsOf({ query: 'اموزش' })).toHaveLength(4);
        expect(idsOf({ query: 'كتاب' })).toEqual(['c6-b3']);
    });

    it('ranks headings first, then blocks with more matches, then by order in the book', () => {
        expect(idsOf({ query: 'آموزش' })).toEqual([
            'c7-b1',
            'c6-b2',
            'c6-b3',
            'c7-b2',
        ]);
    });

    it('follows the order of the book when asked', () => {
        expect(idsOf({ order: SearchOrder.Book, query: 'آموزش' })).toEqual([
            'c6-b2',
            'c6-b3',
            'c7-b1',
            'c7-b2',
        ]);
    });

    it('shows one page of the hits and stays on the last page', () => {
        expect(pageOf(1)).toEqual([1, 'c7-b1', 'c6-b2', 'c6-b3']);
        expect(pageOf(2)).toEqual([2, 'c7-b2']);
        expect(pageOf(99)).toEqual([2, 'c7-b2']);
    });

    it('skips longer words in whole-word mode', () => {
        expect(idsOf({ mode: MatchMode.WholeWord, query: 'آموزش' })).toEqual([
            'c7-b1',
            'c6-b2',
            'c7-b2',
        ]);
    });

    it('filters by chapter and by kind of block', () => {
        expect(idsOf({ chapter: 7, query: 'آموزش' })).toEqual([
            'c7-b1',
            'c7-b2',
        ]);
        expect(idsOf({ kind: BlockKind.ListItem, query: 'آموزش' })).toEqual([
            'c7-b2',
        ]);
        expect(
            idsOf({ chapter: 6, kind: BlockKind.Heading, query: 'آموزش' }),
        ).toEqual([]);
    });

    it('limits the hits but reports how many blocks matched', () => {
        const result = new BookSearch(BLOCKS).search({
            limit: 2,
            mode: MatchMode.Substring,
            query: 'آموزش',
        });

        expect(result.hits).toHaveLength(2);
        expect(result.total).toBe(4);
    });

    it('finds nothing for a blank query', () => {
        expect(
            new BookSearch(BLOCKS).search({
                limit: 20,
                mode: MatchMode.WholeWord,
                query: '  ',
            }),
        ).toEqual({ hits: [], page: 1, total: 0 });
    });

    it('describes each hit with its place, its matches and a score', () => {
        const { hits } = new BookSearch(BLOCKS).search({
            limit: 3,
            mode: MatchMode.WholeWord,
            query: 'آموزش',
        });

        expect(hits[1]).toEqual({
            blockId: 'c6-b2',
            chapter: 6,
            kind: BlockKind.Paragraph,
            matchCount: 3,
            note: null,
            pages: { end: 11, start: 10 },
            score: 0.75,
            snippet: [
                { match: true, text: 'آموزش' },
                { match: false, text: ' در ایران؛ ' },
                { match: true, text: 'آموزش' },
                { match: false, text: ' برای همه و ' },
                { match: true, text: 'آموزش' },
                { match: false, text: ' رایگان' },
            ],
        });
        expect(hits.map((hit) => hit.score)).toEqual([1.5, 0.75, 0.5]);
    });
});

describe('BookSearch snippets', () => {
    it('marks whole words, never part of a word', () => {
        expect(snippetOf('آموزش و بازآموزی', 'موز')).toEqual([
            { match: true, text: 'آموزش' },
            { match: false, text: ' و ' },
            { match: true, text: 'بازآموزی' },
        ]);
    });

    it('marks a word once when it matches more than once', () => {
        expect(snippetOf('ایران', 'ا')).toEqual([
            { match: true, text: 'ایران' },
        ]);
    });

    it('marks every word of a match that spans words', () => {
        expect(snippetOf('در نظام آموزشی کشور', 'نظام آموزش')).toEqual([
            { match: false, text: 'در ' },
            { match: true, text: 'نظام آموزشی' },
            { match: false, text: ' کشور' },
        ]);
    });

    it('cuts a long block around the first match at word boundaries', () => {
        const before = Array.from({ length: 40 }, (_, index) => `پیش${index}`);
        const after = Array.from({ length: 60 }, (_, index) => `پس${index}`);
        const snippet =
            snippetOf([...before, 'آموزش', ...after].join(' '), 'آموزش') ?? [];
        const text = snippet.map((segment) => segment.text).join('');
        const words = text.replaceAll('…', '').trim().split(' ');

        expect(text.startsWith('…')).toBe(true);
        expect(text.endsWith('…')).toBe(true);
        expect(text.length).toBeLessThan(260);
        expect(snippet.filter((segment) => segment.match)).toEqual([
            { match: true, text: 'آموزش' },
        ]);
        expect(
            words.every(
                (word) => word === 'آموزش' || /^(?:پیش|پس)\d+$/u.test(word),
            ),
        ).toBe(true);
    });

    it('shows the cells of a table row without lines, dashes and empty cells', () => {
        expect(
            snippetOf(
                '— | زبان پایه |  | … | هر استان | —',
                'پایه',
                BlockKind.TableRow,
            ),
        ).toEqual([
            { match: false, text: 'زبان ' },
            { match: true, text: 'پایه' },
            { match: false, text: ' · هر استان' },
        ]);
    });

    it('leaves out the marks of the text format', () => {
        expect(
            snippetOf('**۱. رشد انسان؛** ۲. فنلاند\\ ۳. هلند\\', 'فنلاند'),
        ).toEqual([
            { match: false, text: '۱. رشد انسان؛ ۲. ' },
            { match: true, text: 'فنلاند' },
            { match: false, text: ' ۳. هلند' },
        ]);
    });

    it('keeps the signs of code', () => {
        expect(snippetOf('2 ** x | y', 'x', BlockKind.Code)).toEqual([
            { match: false, text: '2 ** ' },
            { match: true, text: 'x' },
            { match: false, text: ' | y' },
        ]);
    });

    it('shows code on one line', () => {
        expect(
            snippetOf('const x =\n    آموزش;', 'آموزش', BlockKind.Code),
        ).toEqual([
            { match: false, text: 'const x = ' },
            { match: true, text: 'آموزش' },
            { match: false, text: ';' },
        ]);
    });
});

describe('BookSearch speed', () => {
    it('searches ten thousand blocks in under 50 ms', () => {
        const search = new BookSearch(bookOf(10_000, 40));
        const run = (mode: MatchMode) => () => {
            search.search({ limit: 50, mode, query: 'آموزش' });
        };
        run(MatchMode.WholeWord)();

        expect(fastestOf(run(MatchMode.Substring))).toBeLessThan(50);
        expect(fastestOf(run(MatchMode.WholeWord))).toBeLessThan(50);
    });
});
