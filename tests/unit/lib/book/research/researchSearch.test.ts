import { describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { researchTextOf } from '~/lib/book/research/researchDocument';
import {
    MAX_HITS_PER_DOCUMENT,
    type ResearchSearchRequest,
    searchResearch,
} from '~/lib/book/research/researchSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';

import { researchFixture, sampleArchive } from './researchFixtures';

const texts = sampleArchive().map(({ id, text }) => researchTextOf(id, text));

function request(
    query: string,
    overrides: Partial<ResearchSearchRequest> = {},
): ResearchSearchRequest {
    return { limit: 100, mode: MatchMode.Substring, query, ...overrides };
}

describe('searchResearch', () => {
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

    it('searches only the requested kind', () => {
        expect(
            searchResearch(
                texts,
                request('آموزش', { kind: DocumentKind.Rc }),
            ).documents.map((document) => document.id),
        ).toEqual(['rc/p16-rc02']);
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

    it('caps the snippets but still counts every match', () => {
        const many = researchTextOf(
            'countries/finland',
            researchFixture(
                'فنلاند.docx',
                Array.from({ length: 25 }, (_, line) => `آموزش ${line}`).join(
                    '\n\n',
                ),
            ).text,
        );

        const [document] = searchResearch([many], request('آموزش')).documents;

        expect(document?.matchCount).toBe(25);
        expect(document?.hits).toHaveLength(MAX_HITS_PER_DOCUMENT);

        const capped = searchResearch(texts, request('آموزش', { limit: 3 }));

        expect(
            capped.documents.map((group) => [group.id, group.hits.length]),
        ).toEqual([
            ['countries/finland', 3],
            ['rc/p16-rc02', 0],
        ]);
        expect(capped.matchCount).toBe(6);
        expect(capped.isComplete).toBe(true);
    });

    it('stops when asked and reports an incomplete result', () => {
        let calls = 0;
        const result = searchResearch(texts, request('آموزش'), () => {
            calls += 1;
            return calls > 1;
        });

        expect(result.isComplete).toBe(false);
        expect(result.documents.map((document) => document.id)).toEqual([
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
