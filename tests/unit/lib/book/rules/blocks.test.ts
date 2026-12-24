import { describe, expect, it } from 'vitest';

import { NO_BREAK_SPACE } from '~/lib/book/characters';
import {
    blockOf,
    boldBlock,
    headingBlock,
    headingOf,
    isFencedCode,
    isQuote,
    isTable,
    joinBlocks,
    sourceBlocksOf,
    stripBold,
} from '~/lib/book/rules/blocks';
import { BlockKind } from '~/lib/book/snapshot';

describe('sourceBlocksOf', () => {
    it('groups consecutive lines into blocks and splits on blank or whitespace-only lines', () => {
        const blocks = sourceBlocksOf(
            `\n# عنوان\n\nسطر یک\nسطر دو\n  \n| a |\n|---|\n| b |\n${NO_BREAK_SPACE}\n`,
        );

        expect(blocks.map((block) => block.lines)).toEqual([
            ['# عنوان'],
            ['سطر یک', 'سطر دو'],
            ['| a |', '|---|', '| b |'],
        ]);
    });

    it('keeps a thematic break in its block without listing it as a part', () => {
        const blocks = sourceBlocksOf('---\n> گزاره\n\nمتن\n***\n');

        expect(blocks.map((block) => block.lines)).toEqual([
            ['---', '> گزاره'],
            ['متن', '***'],
        ]);
        expect(
            blocks.map((block) => block.parts.map((part) => part.kind)),
        ).toEqual([[BlockKind.Quote], [BlockKind.Paragraph]]);
        expect(blocks.map((block) => isQuote(block))).toEqual([true, false]);
    });

    it('keeps a fenced code block whole across its blank lines', () => {
        const blocks = sourceBlocksOf('```\nیک\n\nدو\n```\n\nمتن\n');

        expect(blocks.map((block) => block.lines)).toEqual([
            ['```', 'یک', '', 'دو', '```'],
            ['متن'],
        ]);
        expect(blocks.map((block) => isFencedCode(block))).toEqual([
            true,
            false,
        ]);
    });

    it('keeps blank quote lines inside their quote', () => {
        const blocks = sourceBlocksOf('> یک\n>\n> دو\n');

        expect(blocks.map((block) => block.lines)).toEqual([
            ['> یک', '>', '> دو'],
        ]);
        expect(blocks.map((block) => isQuote(block))).toEqual([true]);
    });

    it('describes each block with the shared Markdown parser', () => {
        const [heading, paragraph, table] = sourceBlocksOf(
            '## **درآمد**\n\nمتن\n\n| a |\n|---|\n| b |\n',
        );

        expect(heading?.parts.map((part) => part.kind)).toEqual([
            BlockKind.Heading,
        ]);
        expect(paragraph?.parts[0]?.text).toBe('متن');
        expect(table?.parts.map((part) => part.kind)).toEqual([
            BlockKind.TableRow,
            BlockKind.TableRow,
        ]);
    });

    it('returns no blocks for an empty document', () => {
        expect(sourceBlocksOf('')).toEqual([]);
        expect(sourceBlocksOf('\n \n')).toEqual([]);
    });
});

describe('joinBlocks', () => {
    it('separates blocks with one blank line and ends with a newline', () => {
        expect(joinBlocks([blockOf('# a'), blockOf('b', 'c')])).toBe(
            '# a\n\nb\nc\n',
        );
    });

    it('writes nothing for no blocks', () => {
        expect(joinBlocks([])).toBe('');
    });
});

describe('stripBold', () => {
    it.each([
        ['**فصل ششم**', 'فصل ششم'],
        ['  ** فصل ششم **  ', 'فصل ششم'],
        ['**الف** و **ب**', 'الف و ب'],
        ['بدون تأکید', 'بدون تأکید'],
        ['****', ''],
        ['**', ''],
    ])('turns %j into %j', (text, expected) => {
        expect(stripBold(text)).toBe(expected);
    });
});

describe('headingOf', () => {
    it('reads a one-line ATX heading with its level and unbolded text', () => {
        expect(headingOf(blockOf('## **آغاز فصل**'))).toEqual({
            level: 2,
            text: 'آغاز فصل',
        });
    });

    it('keeps inline Markdown other than bold in the heading text', () => {
        expect(
            headingOf(blockOf(String.raw`# **TEMPORAL\_PROFILE** [منبع](x)`)),
        ).toEqual({ level: 1, text: String.raw`TEMPORAL\_PROFILE [منبع](x)` });
    });

    it.each([
        [blockOf('# عنوان', 'ادامه')],
        [blockOf('#بدون فاصله')],
        [blockOf('####### هفت')],
        [blockOf('متن')],
    ])('is null for %j', (block) => {
        expect(headingOf(block)).toBeNull();
    });
});

describe('block kinds', () => {
    it('recognises quotes, fenced code and tables', () => {
        expect(isQuote(blockOf('> گزاره', '>', '> ادامه'))).toBe(true);
        expect(isQuote(blockOf('متن'))).toBe(false);
        expect(isFencedCode(blockOf('```', 'کد', '```'))).toBe(true);
        expect(isTable(blockOf('|  |', '|---|', '| الف |'))).toBe(true);
        expect(isTable(blockOf('| بدون جداکننده |'))).toBe(false);
    });

    it('lists only content blocks as parts', () => {
        expect(blockOf('---').parts).toEqual([]);
        expect(isTable(blockOf('| الف |', '|---|', '| ب |', '---'))).toBe(true);
    });
});

describe('block builders', () => {
    it('writes headings and bold paragraphs', () => {
        expect(headingBlock(3, 'عنوان')).toEqual(blockOf('### عنوان'));
        expect(boldBlock('گزاره')).toEqual(blockOf('**گزاره**'));
    });
});
