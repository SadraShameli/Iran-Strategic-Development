import { describe, expect, it } from 'vitest';

import type { ResearchText } from '~/lib/book/research/researchText';

import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    ResearchScan,
    type ResearchSearchRequest,
    type ResearchSearchResult,
} from '~/lib/book/research/researchSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';

import {
    researchFixture,
    researchTextOf,
    sampleArchive,
} from './researchFixtures';

const texts = sampleArchive().map(({ id, text }) => researchTextOf(id, text));

function request(
    query: string,
    overrides: Partial<ResearchSearchRequest> = {},
): ResearchSearchRequest {
    return { limit: 100, mode: MatchMode.Substring, query, ...overrides };
}

function searchResearch(
    sources: readonly ResearchText[],
    asked: ResearchSearchRequest,
): ResearchSearchResult {
    const scan = new ResearchScan(sources, asked);
    while (!scan.isComplete) scan.scanNext();
    return scan.result();
}

describe('ResearchScan', () => {
    it('groups matches by document with file line numbers and whole-word snippets', () => {
        expect(searchResearch(texts, request('آموزش'))).toEqual({
            documents: [
                {
                    hits: [
                        {
                            line: 9,
                            snippet: [
                                { match: false, text: 'نظام ' },
                                { match: true, text: 'آموزشی' },
                                { match: false, text: ' فنلاند' },
                            ],
                        },
                        {
                            line: 11,
                            snippet: [
                                { match: true, text: 'آموزش' },
                                {
                                    match: false,
                                    text: ' در فنلاند رایگان است و ',
                                },
                                { match: true, text: 'آموزش' },
                                {
                                    match: false,
                                    text: ' عمومی نه سال طول می‌کشد.',
                                },
                            ],
                        },
                        {
                            line: 13,
                            snippet: [
                                { match: false, text: 'معلمان فنلاند ' },
                                { match: true, text: 'آموزشي' },
                                { match: false, text: ' دانشگاهی می‌بینند.' },
                            ],
                        },
                    ],
                    id: 'countries/finland',
                    kind: DocumentKind.Country,
                    lineCount: 3,
                    matchCount: 4,
                    title: 'فنلاند',
                },
                {
                    hits: [
                        {
                            line: 9,
                            snippet: [
                                { match: false, text: 'P16-RC02 ـ مرز ' },
                                { match: true, text: 'آموزش' },
                            ],
                        },
                        {
                            line: 11,
                            snippet: [
                                { match: true, text: 'آموزش' },
                                { match: false, text: ' عمومی و دانش‌آموزان.' },
                            ],
                        },
                    ],
                    id: 'rc/p16-rc02',
                    kind: DocumentKind.Rc,
                    lineCount: 2,
                    matchCount: 2,
                    title: 'P16-RC02',
                },
            ],
            isComplete: true,
            matchCount: 6,
        });
    });

    it('folds Persian spellings and honours whole-word and exact modes', () => {
        const lines = (query: string, mode: MatchMode) =>
            searchResearch(texts, request(query, { mode })).documents.map(
                (document) => [
                    document.id,
                    document.hits.map((hit) => hit.line),
                ],
            );

        expect(lines('آموزشی', MatchMode.Substring)).toEqual([
            ['countries/finland', [9, 13]],
        ]);
        expect(lines('آموزش', MatchMode.WholeWord)).toEqual([
            ['countries/finland', [11]],
            ['rc/p16-rc02', [9, 11]],
        ]);
        expect(lines('آموزشي', MatchMode.Exact)).toEqual([
            ['countries/finland', [13]],
        ]);
    });

    it('never matches the front matter', () => {
        expect(searchResearch(texts, request('docx')).documents).toEqual([]);
        expect(
            searchResearch(texts, request('P16-RC02')).documents.map(
                (document) => document.hits.map((hit) => hit.line),
            ),
        ).toEqual([[9]]);
    });

    it('reads on in one document, after a line', () => {
        const [finland, ...others] = searchResearch(
            texts,
            request('آموزش', { after: 9, id: 'countries/finland', limit: 1 }),
        ).documents;

        expect(others).toEqual([]);
        expect(finland?.hits.map((hit) => hit.line)).toEqual([11]);
        expect(finland?.lineCount).toBe(3);
    });

    it('trims a long line around the match and marks the cuts', () => {
        const words = Array.from({ length: 80 }, () => 'واژه').join(' ');
        const long = researchTextOf(
            'countries/finland',
            researchFixture('فنلاند.docx', `${words} آموزش ${words}\n`).text,
        );

        const [hit] =
            searchResearch([long], request('موز')).documents[0]?.hits ?? [];

        expect(hit?.snippet[0]?.text.startsWith('…')).toBe(true);
        expect(hit?.snippet.at(-1)?.text.endsWith('…')).toBe(true);
        expect(hit?.snippet.filter((segment) => segment.match)).toEqual([
            { match: true, text: 'آموزش' },
        ]);
        expect(
            hit?.snippet.map((segment) => segment.text).join('').length,
        ).toBeLessThan(300);
    });

    it('shows lines of every document and counts all of them', () => {
        const many = researchTextOf(
            'rc/p16-rc05',
            researchFixture(
                'P16-RC05.docx',
                Array.from(
                    { length: 25 },
                    (_, line) => `آموزش ${line} آموزش`,
                ).join('\n\n'),
            ).text,
        );

        const { documents, matchCount } = searchResearch(
            [many, ...texts],
            request('آموزش', { limit: 2 }),
        );

        expect(
            documents.map((group) => [
                group.id,
                group.hits.length,
                group.lineCount,
                group.matchCount,
            ]),
        ).toEqual([
            ['rc/p16-rc05', 2, 25, 50],
            ['countries/finland', 2, 3, 4],
            ['rc/p16-rc02', 2, 2, 2],
        ]);
        expect(matchCount).toBe(56);
    });

    it('finds only what a reader sees', () => {
        const page = researchTextOf(
            'countries/finland',
            researchFixture(
                'فنلاند.docx',
                [
                    '**ROSE:** [garden](https://example.org/tulip)\\',
                    'soil and',
                    'water\\',
                    'ROSE',
                ].join('\n'),
            ).text,
        );
        const lines = (query: string, mode = MatchMode.Substring) =>
            searchResearch([page], request(query, { mode })).documents.flatMap(
                ({ hits }) => hits.map(({ line }) => line),
            );

        expect(lines('**')).toEqual([]);
        expect(lines('tulip')).toEqual([]);
        expect(lines('garden')).toEqual([9]);
        expect(lines('soil and water')).toEqual([10]);
        expect(lines('soil and water', MatchMode.Exact)).toEqual([10]);
        expect(lines('ROSE')).toEqual([9, 12]);
    });

    it('is incomplete until every document was read', () => {
        const scan = new ResearchScan(texts, request('آموزش'));
        scan.scanNext();

        expect(scan.result().isComplete).toBe(false);
        expect(scan.result().documents.map((document) => document.id)).toEqual([
            'countries/finland',
        ]);
    });

    it('finds nothing for a query without searchable characters', () => {
        expect(searchResearch(texts, request(' ـ '))).toEqual({
            documents: [],
            isComplete: true,
            matchCount: 0,
        });
    });
});
