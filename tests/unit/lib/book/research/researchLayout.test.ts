import { describe, expect, it } from 'vitest';

import {
    anchorLine,
    chunkOfLine,
    GroupKind,
    headingNamed,
    layoutResearchDocument,
    sectionAt,
} from '~/lib/book/research/researchLayout';

const BODY = [
    '# **فنلاند**',
    '',
    'متن *نخست*',
    'ادامه متن',
    '',
    '- بند یک',
    '- بند دو',
    '  - بند تو در تو',
    '',
    '1. یکم',
    '2. دوم',
    '',
    '> نقل یک',
    '>',
    '> نقل دو',
    '',
    '| ستون | مقدار |',
    '|---|---:|',
    '| الف | ۱ |',
    String.raw`| ب \| ج | ۲ |`,
    '',
    '---',
    '',
    '```',
    'کد',
    '',
    'ادامه کد',
    '```',
    '',
    '## بخش دوم',
    '',
    'متن پایانی',
    '',
].join('\n');

const FIRST_LINE = 9;

describe('layoutResearchDocument', () => {
    it('groups blocks into headings, paragraphs, lists, quotes, tables, breaks and code with file lines', () => {
        const layout = layoutResearchDocument(BODY, FIRST_LINE);

        expect(layout.chunks.flatMap((chunk) => chunk.groups)).toEqual([
            {
                endLine: 9,
                heading: 0,
                kind: GroupKind.Heading,
                level: 1,
                line: 9,
                source: '**فنلاند**',
            },
            {
                endLine: 12,
                kind: GroupKind.Paragraph,
                line: 11,
                source: 'متن *نخست*\nادامه متن',
            },
            {
                endLine: 16,
                items: [
                    { depth: 0, endLine: 14, line: 14, source: 'بند یک' },
                    { depth: 0, endLine: 15, line: 15, source: 'بند دو' },
                    { depth: 1, endLine: 16, line: 16, source: 'بند تو در تو' },
                ],
                kind: GroupKind.List,
                line: 14,
                ordered: false,
            },
            {
                endLine: 19,
                items: [
                    { depth: 0, endLine: 18, line: 18, source: 'یکم' },
                    { depth: 0, endLine: 19, line: 19, source: 'دوم' },
                ],
                kind: GroupKind.List,
                line: 18,
                ordered: true,
            },
            {
                endLine: 23,
                kind: GroupKind.Quote,
                line: 21,
                paragraphs: [
                    { endLine: 22, line: 21, source: 'نقل یک' },
                    { endLine: 23, line: 23, source: 'نقل دو' },
                ],
            },
            {
                alignments: [null, 'right'],
                endLine: 28,
                header: ['ستون', 'مقدار'],
                kind: GroupKind.Table,
                line: 25,
                rows: [
                    { cells: ['الف', '۱'], line: 27 },
                    { cells: [String.raw`ب \| ج`, '۲'], line: 28 },
                ],
            },
            { endLine: 30, kind: GroupKind.Break, line: 30 },
            {
                endLine: 36,
                kind: GroupKind.Code,
                line: 32,
                source: 'کد\n\nادامه کد',
            },
            {
                endLine: 38,
                heading: 1,
                kind: GroupKind.Heading,
                level: 2,
                line: 38,
                source: 'بخش دوم',
            },
            {
                endLine: 40,
                kind: GroupKind.Paragraph,
                line: 40,
                source: 'متن پایانی',
            },
        ]);
        expect(layout.headings).toEqual([
            { chunk: 0, level: 1, line: 9, text: 'فنلاند' },
            { chunk: 0, level: 2, line: 38, text: 'بخش دوم' },
        ]);
    });

    it('splits a long document into chunks at headings', () => {
        const sections = Array.from(
            { length: 30 },
            (_, index) => `## بخش ${String(index)}\n\n${'واژه '.repeat(100)}`,
        ).join('\n\n');

        const layout = layoutResearchDocument(sections, 1, 2000);

        expect(layout.chunks.length).toBeGreaterThan(5);
        for (const chunk of layout.chunks) {
            expect(chunk.groups[0]?.kind).toBe(GroupKind.Heading);
        }
        expect(layout.chunks.map((chunk) => chunk.index)).toEqual(
            layout.chunks.map((_, index) => index),
        );
        expect(layout.headings.map((heading) => heading.chunk)).toEqual(
            layout.headings.map((heading) => chunkOfLine(layout, heading.line)),
        );
    });

    it('keeps a table, list or quote whole even past the chunk size', () => {
        const table = [
            '| الف | ب |',
            '|---|---|',
            ...Array.from({ length: 200 }, () => '| متن بلند جدول | مقدار |'),
        ].join('\n');

        const layout = layoutResearchDocument(
            `متن\n\n${table}\n\nپایان\n`,
            1,
            500,
        );

        const tables = layout.chunks
            .flatMap((chunk) => chunk.groups)
            .filter((group) => group.kind === GroupKind.Table);
        expect(tables).toHaveLength(1);
        expect(
            tables[0]?.kind === GroupKind.Table && tables[0].rows,
        ).toHaveLength(200);
    });

    it('finds where to scroll for a line, the section around it and a heading by name', () => {
        const layout = layoutResearchDocument(BODY, FIRST_LINE);

        expect(anchorLine(layout, 12)).toBe(11);
        expect(anchorLine(layout, 15)).toBe(15);
        expect(anchorLine(layout, 22)).toBe(21);
        expect(anchorLine(layout, 28)).toBe(28);
        expect(anchorLine(layout, 13)).toBe(14);
        expect(anchorLine(layout, 1)).toBe(9);
        expect(anchorLine(layout, 999)).toBe(40);
        expect(sectionAt(layout, 40)?.text).toBe('بخش دوم');
        expect(sectionAt(layout, 20)?.text).toBe('فنلاند');
        expect(sectionAt(layout, 5)).toBeNull();
        expect(headingNamed(layout, 'بخش دوم')?.line).toBe(38);
        expect(headingNamed(layout, 'نیست')).toBeNull();
    });

    it('lays out an empty document as nothing', () => {
        expect(layoutResearchDocument('', 9)).toEqual({
            chunks: [],
            headings: [],
        });
        expect(anchorLine(layoutResearchDocument('', 9), 9)).toBeNull();
    });
});
