import { describe, expect, it } from 'vitest';

import { InlineKind, inlineTokens } from '~/lib/book/research/researchInline';

const text = (value: string) => ({ kind: InlineKind.Text, text: value });

describe('inlineTokens', () => {
    it('keeps plain Persian text as one text token', () => {
        expect(inlineTokens('نظام آموزشی فنلاند')).toEqual([
            text('نظام آموزشی فنلاند'),
        ]);
    });

    it('reads strong, emphasis and strikethrough, also nested', () => {
        expect(
            inlineTokens(
                '**مهم** و *تأکید* و _نکته_ و ~~حذف~~ و **الف *ب* ج**',
            ),
        ).toEqual([
            { children: [text('مهم')], kind: InlineKind.Strong },
            text(' و '),
            { children: [text('تأکید')], kind: InlineKind.Emphasis },
            text(' و '),
            { children: [text('نکته')], kind: InlineKind.Emphasis },
            text(' و '),
            { children: [text('حذف')], kind: InlineKind.Strike },
            text(' و '),
            {
                children: [
                    text('الف '),
                    { children: [text('ب')], kind: InlineKind.Emphasis },
                    text(' ج'),
                ],
                kind: InlineKind.Strong,
            },
        ]);
    });

    it('leaves stray or spaced markers as text', () => {
        expect(inlineTokens('snake_case_name و 2 * 3 * 4 و **باز')).toEqual([
            text('snake_case_name و 2 * 3 * 4 و **باز'),
        ]);
    });

    it('reads code spans literally', () => {
        expect(inlineTokens('کد `a**b` اینجا')).toEqual([
            text('کد '),
            { kind: InlineKind.Code, text: 'a**b' },
            text(' اینجا'),
        ]);
    });

    it('reads links and images and drops unsafe link targets', () => {
        expect(
            inlineTokens(
                '[منبع](https://example.com/a_(b)) و [بد](javascript:alert(1)) و ![نمودار](media/image1.png) و <https://isin.ir/x>',
            ),
        ).toEqual([
            {
                children: [text('منبع')],
                href: 'https://example.com/a_(b)',
                kind: InlineKind.Link,
            },
            text(' و '),
            { children: [text('بد')], href: null, kind: InlineKind.Link },
            text(' و '),
            { alt: 'نمودار', kind: InlineKind.Image },
            text(' و '),
            {
                children: [text('https://isin.ir/x')],
                href: 'https://isin.ir/x',
                kind: InlineKind.Link,
            },
        ]);
    });

    it('never produces HTML: tags stay text and escapes are resolved', () => {
        expect(
            inlineTokens(String.raw`<b>سلام</b> و \<NULL\> و \*نه\*`),
        ).toEqual([text('<b>سلام</b> و <NULL> و *نه*')]);
    });

    it('turns a trailing backslash into a line break and joins soft breaks', () => {
        expect(inlineTokens('سطر یک\\\nسطر دو\nسطر سه')).toEqual([
            text('سطر یک'),
            { kind: InlineKind.Break },
            text('سطر دو سطر سه'),
        ]);
    });
});
