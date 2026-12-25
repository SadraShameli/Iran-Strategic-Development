import { describe, expect, it } from 'vitest';

import {
    countWords,
    MarkupKind,
    parseMarkdownBlocks,
    plainText,
} from '~/lib/book/markdown';
import { BlockKind } from '~/lib/book/snapshot';

function kinds(source: string) {
    return parseMarkdownBlocks(source).map((block) => [block.kind, block.text]);
}

describe('parseMarkdownBlocks', () => {
    it('reads ATX headings with their level, text and line', () => {
        expect(
            parseMarkdownBlocks(
                '# پشت‌بام ایران ۱۴۵۰\n\n## آغاز فصل ##\n###### ریز\n#بی‌فاصله',
            ),
        ).toEqual([
            {
                endLine: 1,
                kind: BlockKind.Heading,
                level: 1,
                line: 1,
                source: '# پشت‌بام ایران ۱۴۵۰',
                text: 'پشت‌بام ایران ۱۴۵۰',
            },
            {
                endLine: 3,
                kind: BlockKind.Heading,
                level: 2,
                line: 3,
                source: '## آغاز فصل ##',
                text: 'آغاز فصل',
            },
            {
                endLine: 4,
                kind: BlockKind.Heading,
                level: 6,
                line: 4,
                source: '###### ریز',
                text: 'ریز',
            },
            {
                endLine: 5,
                kind: BlockKind.Paragraph,
                level: null,
                line: 5,
                source: '#بی‌فاصله',
                text: '#بی‌فاصله',
            },
        ]);
    });

    it('joins the lines of a paragraph and strips inline markup', () => {
        expect(
            parseMarkdownBlocks(
                '**آبیاری به‌عنوان کار روزانه**\n\nخط یک با [پیوند](https://example.org) و `کد`\nو *تأکید* و ~~حذف~~ و <br> و \\*ستاره\\*',
            ),
        ).toEqual([
            {
                endLine: 1,
                kind: BlockKind.Paragraph,
                level: null,
                line: 1,
                source: '**آبیاری به‌عنوان کار روزانه**',
                text: 'آبیاری به‌عنوان کار روزانه',
            },
            {
                endLine: 4,
                kind: BlockKind.Paragraph,
                level: null,
                line: 3,
                source: 'خط یک با [پیوند](https://example.org) و `کد`\nو *تأکید* و ~~حذف~~ و <br> و \\*ستاره\\*',
                text: 'خط یک با پیوند و کد و تأکید و حذف و و *ستاره*',
            },
        ]);
    });

    it('reads every list item as its own block, with continuation lines', () => {
        expect(
            parseMarkdownBlocks(
                '- حق آموزش؛\n\n- نابرابری\n  ادامه\n* ستاره\n1. یکم\n2) دوم\n    - تو در تو',
            ),
        ).toMatchObject([
            { kind: BlockKind.ListItem, line: 1, text: 'حق آموزش؛' },
            {
                endLine: 4,
                kind: BlockKind.ListItem,
                line: 3,
                source: '- نابرابری\n  ادامه',
                text: 'نابرابری ادامه',
            },
            { kind: BlockKind.ListItem, line: 5, text: 'ستاره' },
            { kind: BlockKind.ListItem, line: 6, text: 'یکم' },
            { kind: BlockKind.ListItem, line: 7, text: 'دوم' },
            { kind: BlockKind.ListItem, line: 8, text: 'تو در تو' },
        ]);
    });

    it('keeps «۱.» as a paragraph, as CommonMark does', () => {
        expect(kinds('۱. بند اول')).toEqual([
            [BlockKind.Paragraph, '۱. بند اول'],
        ]);
    });

    it('reads a quote, split into paragraphs at empty quote lines, with lazy continuation', () => {
        expect(
            parseMarkdownBlocks('> گزاره یک\n> ادامه\n>\n> گزاره دو\nتنبل'),
        ).toMatchObject([
            {
                endLine: 3,
                kind: BlockKind.Quote,
                line: 1,
                source: '> گزاره یک\n> ادامه\n>',
                text: 'گزاره یک ادامه',
            },
            {
                endLine: 5,
                kind: BlockKind.Quote,
                line: 4,
                source: '> گزاره دو\nتنبل',
                text: 'گزاره دو تنبل',
            },
        ]);
    });

    it('reads a heading inside a quote as a heading, like the renderer', () => {
        expect(kinds('> ## عنوان\n> متن')).toEqual([
            [BlockKind.Heading, 'عنوان'],
            [BlockKind.Quote, 'متن'],
        ]);
        expect(parseMarkdownBlocks('> ## عنوان')).toMatchObject([
            { endLine: 1, line: 1, source: '> ## عنوان' },
        ]);
    });

    it('reads table rows, keeping the delimiter row with the header row', () => {
        expect(
            parseMarkdownBlocks(
                '| شایستگی | مسئولیت |\n|:--:|----|\n| هویت | مطالعات \\| فرهنگ |\n| تفکر | **ریاضی** |\n\nپس از جدول',
            ),
        ).toMatchObject([
            {
                endLine: 2,
                kind: BlockKind.TableRow,
                line: 1,
                source: '| شایستگی | مسئولیت |\n|:--:|----|',
                text: 'شایستگی | مسئولیت',
            },
            {
                kind: BlockKind.TableRow,
                line: 3,
                text: 'هویت | مطالعات | فرهنگ',
            },
            { kind: BlockKind.TableRow, line: 4, text: 'تفکر | ریاضی' },
            { kind: BlockKind.Paragraph, line: 6, text: 'پس از جدول' },
        ]);
    });

    it('treats pipes without a delimiter row as a paragraph', () => {
        expect(kinds('| تنها |')).toEqual([[BlockKind.Paragraph, '| تنها |']]);
    });

    it('keeps code fences verbatim and ignores headings inside them', () => {
        expect(
            parseMarkdownBlocks('```\n# نه عنوان\n  فاصله\n```\nبعد'),
        ).toEqual([
            {
                endLine: 4,
                kind: BlockKind.Code,
                level: null,
                line: 1,
                source: '```\n# نه عنوان\n  فاصله\n```',
                text: '# نه عنوان\n  فاصله',
            },
            {
                endLine: 5,
                kind: BlockKind.Paragraph,
                level: null,
                line: 5,
                source: 'بعد',
                text: 'بعد',
            },
        ]);
    });

    it('reads code between three signs on one line as text, not as a fence', () => {
        expect(kinds('```کد``` باغ\n\nخاک')).toEqual([
            [BlockKind.Paragraph, 'کد باغ'],
            [BlockKind.Paragraph, 'خاک'],
        ]);
    });

    it('runs a fence that is never closed to the end of the document', () => {
        expect(parseMarkdownBlocks('متن\n\n~~~\nکد\n')).toEqual([
            {
                endLine: 1,
                kind: BlockKind.Paragraph,
                level: null,
                line: 1,
                source: 'متن',
                text: 'متن',
            },
            {
                endLine: 4,
                kind: BlockKind.Code,
                level: null,
                line: 3,
                source: '~~~\nکد',
                text: 'کد',
            },
        ]);
    });

    it('reads setext headings and gives thematic breaks their own blocks', () => {
        expect(
            parseMarkdownBlocks(
                'عنوان یک\n===\n\nعنوان دو\n---\n\n---\n\n***\nمتن',
            ),
        ).toEqual([
            {
                endLine: 2,
                kind: BlockKind.Heading,
                level: 1,
                line: 1,
                source: 'عنوان یک\n===',
                text: 'عنوان یک',
            },
            {
                endLine: 5,
                kind: BlockKind.Heading,
                level: 2,
                line: 4,
                source: 'عنوان دو\n---',
                text: 'عنوان دو',
            },
            {
                endLine: 7,
                kind: MarkupKind.ThematicBreak,
                level: null,
                line: 7,
                source: '---',
                text: '',
            },
            {
                endLine: 9,
                kind: MarkupKind.ThematicBreak,
                level: null,
                line: 9,
                source: '***',
                text: '',
            },
            {
                endLine: 10,
                kind: BlockKind.Paragraph,
                level: null,
                line: 10,
                source: 'متن',
                text: 'متن',
            },
        ]);
    });

    it('handles Windows line endings and tabs, keeping tabs in the source', () => {
        expect(kinds('# عنوان\r\n\r\nمتن\tبا\tتب\r\n')).toEqual([
            [BlockKind.Heading, 'عنوان'],
            [BlockKind.Paragraph, 'متن با تب'],
        ]);
        expect(parseMarkdownBlocks('الف\tب\r\nج\r\n')).toMatchObject([
            { endLine: 2, line: 1, source: 'الف\tب\nج' },
        ]);
    });

    it('keeps blank quote lines with their quote, and starts a quote at its first line', () => {
        expect(
            parseMarkdownBlocks('>\n> ## عنوان\n>\n> متن\n>\n\n>\n>'),
        ).toMatchObject([
            { endLine: 3, kind: BlockKind.Heading, line: 1, text: 'عنوان' },
            { endLine: 5, kind: BlockKind.Quote, line: 4, text: 'متن' },
            { endLine: 8, kind: BlockKind.Quote, line: 7, text: '' },
        ]);
    });

    it('computes the plain text of a block only when it is read', () => {
        const [block] = parseMarkdownBlocks(
            '**پررنگ** و [پیوند](https://x.org)',
        );

        expect(Object.getOwnPropertyDescriptor(block, 'text')).toHaveProperty(
            'get',
        );
        expect(block?.text).toBe('پررنگ و پیوند');
        expect({ ...block }).toMatchObject({ text: 'پررنگ و پیوند' });
        expect(JSON.stringify(block)).toContain(
            '"source":"**پررنگ** و [پیوند](https://x.org)","text":"پررنگ و پیوند"',
        );
    });

    it('returns nothing for an empty document', () => {
        expect(parseMarkdownBlocks('')).toEqual([]);
        expect(parseMarkdownBlocks('\n\n  \n')).toEqual([]);
    });
});

describe('parseMarkdownBlocks line coverage', () => {
    const DOCUMENT = [
        '# عنوان',
        '',
        'پاراگراف',
        'ادامه',
        '',
        '---',
        '',
        '> نقل یک',
        '>',
        '> نقل دو',
        '>',
        '',
        '| الف | ب |',
        '| --- | --- |',
        '| ۱ | ۲ |',
        '',
        '***',
        '- مورد',
        '  ادامه',
        '```text',
        'کد',
        '',
        '```',
        'عنوان دوم',
        '===',
        '___',
        '>',
        '> نقل سه',
        'تنبل',
        '    تورفته',
        '<!-- یادداشت -->',
    ].join('\n');

    it('puts every non-blank line in exactly one block', () => {
        const blocks = parseMarkdownBlocks(DOCUMENT);
        const owners = DOCUMENT.split('\n').map(
            (_, index) =>
                blocks.filter(
                    (block) =>
                        block.line <= index + 1 && index + 1 <= block.endLine,
                ).length,
        );

        expect(
            DOCUMENT.split('\n').flatMap((line, index) =>
                line.trim() === '' || owners[index] === 1 ? [] : index + 1,
            ),
        ).toEqual([]);
        expect(owners.every((count) => count <= 1)).toBe(true);
    });

    it('gives each construct a block of its own kind', () => {
        expect(
            parseMarkdownBlocks(DOCUMENT).map((block) => [
                block.kind,
                block.line,
                block.endLine,
            ]),
        ).toEqual([
            [BlockKind.Heading, 1, 1],
            [BlockKind.Paragraph, 3, 4],
            [MarkupKind.ThematicBreak, 6, 6],
            [BlockKind.Quote, 8, 9],
            [BlockKind.Quote, 10, 11],
            [BlockKind.TableRow, 13, 14],
            [BlockKind.TableRow, 15, 15],
            [MarkupKind.ThematicBreak, 17, 17],
            [BlockKind.ListItem, 18, 19],
            [BlockKind.Code, 20, 23],
            [BlockKind.Heading, 24, 25],
            [MarkupKind.ThematicBreak, 26, 26],
            [BlockKind.Quote, 27, 31],
        ]);
    });
});

describe('plainText', () => {
    it('keeps the words a reader sees', () => {
        expect(
            plainText(
                '![تصویر](a.png) <span>متن</span> [پیوند](b) <https://x.org> __قوی__',
            ),
        ).toBe('تصویر متن پیوند https://x.org قوی');
    });

    it('leaves underscores inside words alone', () => {
        expect(plainText('snake_case_name')).toBe('snake_case_name');
    });
});

describe('countWords', () => {
    it('counts words separated by whitespace, keeping half-space words whole', () => {
        expect(countWords('می‌شود  که   این\nسه')).toBe(4);
        expect(countWords('')).toBe(0);
    });

    it('does not count separators and dashes as words', () => {
        expect(countWords('یک | دو — سه')).toBe(3);
    });
});
