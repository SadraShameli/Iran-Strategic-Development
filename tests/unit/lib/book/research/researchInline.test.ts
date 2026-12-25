import { describe, expect, it } from 'vitest';

import {
    InlineKind,
    inlineText,
    type InlineToken,
    inlineTokens,
} from '~/lib/book/research/researchInline';

const text = (value: string): InlineToken => ({
    kind: InlineKind.Text,
    text: value,
});
const strong = (...children: InlineToken[]): InlineToken => ({
    children,
    kind: InlineKind.Strong,
});
const emphasis = (...children: InlineToken[]): InlineToken => ({
    children,
    kind: InlineKind.Emphasis,
});
const lineBreak: InlineToken = { kind: InlineKind.Break };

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

    it('leaves single stars and underscores that mark nothing as text', () => {
        expect(
            inlineTokens(String.raw`snake_case__name و 2 * 3 * 4 و ROSE\*`),
        ).toEqual([text('snake_case__name و 2 * 3 * 4 و ROSE*')]);
    });

    it('drops bold marks without a partner, escaped or not', () => {
        expect(inlineTokens('یک **باز')).toEqual([text('یک باز')]);
        expect(inlineTokens(String.raw`\*\*گل لاله`)).toEqual([
            text('گل لاله'),
        ]);
        expect(inlineTokens(String.raw`بند آخر\*\*`)).toEqual([
            text('بند آخر'),
        ]);
    });

    it('closes bold with an escaped mark at the end of a line and breaks the line', () => {
        expect(
            inlineTokens(
                '**نیاز گل:\\**\nآب و خاک\n**گل‌ها:\\**\nلاله / رز\n**پایان\\**',
            ),
        ).toEqual([
            strong(text('نیاز گل:')),
            lineBreak,
            text('آب و خاک\n'),
            strong(text('گل‌ها:')),
            lineBreak,
            text('لاله / رز\n'),
            strong(text('پایان')),
        ]);
    });

    it('reads a pair of escaped double stars as bold', () => {
        expect(inlineTokens(String.raw`۱. \*\*گل سرخ\*\* \[R1\]`)).toEqual([
            text('۱. '),
            strong(text('گل سرخ')),
            text(' [R1]'),
        ]);
    });

    it('reads a title in escaped stars inside bold', () => {
        const title = emphasis(text('Garden Law'));
        expect(inlineTokens(String.raw`**عنوان: \*Garden Law\***`)).toEqual([
            strong(text('عنوان: '), title),
        ]);
    });

    it('reads three stars as bold and italic without leaving one over', () => {
        const view = strong(text('گل زرد'));
        expect(inlineTokens('***گل زرد*** پایان')).toEqual([
            emphasis(view),
            text(' پایان'),
        ]);
    });

    it('never lets italic end inside a link', () => {
        const link: InlineToken = {
            children: [emphasis(text('https://example.com/a'))],
            href: 'https://example.com/a',
            kind: InlineKind.Link,
        };
        expect(
            inlineTokens(
                '*Garden Guide.\\*\n[*https://example.com/a*](https://example.com/a)',
            ),
        ).toEqual([emphasis(text('Garden Guide.')), lineBreak, link]);
        expect(
            inlineTokens(
                '[*https://example.com/a\\*\n](https://example.com/a) بعد',
            ),
        ).toEqual([link, lineBreak, text(' بعد')]);
        expect(inlineTokens('*باز [منبع*](https://example.com/a)')).toEqual([
            text('*باز '),
            {
                children: [text('منبع*')],
                href: 'https://example.com/a',
                kind: InlineKind.Link,
            },
        ]);
    });

    it('keeps the line break between web addresses that ends the text of a link', () => {
        const link = (href: string): InlineToken => ({
            children: [text(href)],
            href,
            kind: InlineKind.Link,
        });
        const [first, second] = [
            'https://example.com/a',
            'https://example.com/b',
        ];

        expect(inlineTokens(`[${first}\\\n](${first})<${second}>`)).toEqual([
            link(first),
            lineBreak,
            link(second),
        ]);
        expect(inlineTokens(`[${first}\\\n](${first})`)).toEqual([link(first)]);
        expect(inlineTokens(`![rose\\\n](a.png)garden`)).toEqual([
            { alt: 'rose', kind: InlineKind.Image },
            lineBreak,
            text('garden'),
        ]);
    });

    it('drops a line break mark that ends the text', () => {
        expect(inlineTokens('آبیاری:\\')).toEqual([text('آبیاری:')]);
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

    it('leaves words in round brackets alone when they are no address', () => {
        const source = '[باغ](خاک و آب) و [گل](سرخ (۲۰))';

        expect(inlineTokens(source)).toEqual([text(source)]);
        expect(inlineTokens('[باغ](<https://example.com/a> "عنوان")')).toEqual([
            {
                children: [text('باغ')],
                href: 'https://example.com/a',
                kind: InlineKind.Link,
            },
        ]);
    });

    it('draws no link that has nothing to press', () => {
        expect(inlineTokens('باغ[](https://example.com/a) گل')).toEqual([
            text('باغ گل'),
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
            text('سطر دو\nسطر سه'),
        ]);
    });
});

describe('inlineText', () => {
    it('gives the words a reader sees, on one line', () => {
        expect(
            inlineText(
                '**گل = لاله**\\\n→ [پیوند](https://example.com) \\> `کد` ![نقشه](a.png)',
            ),
        ).toBe('گل = لاله → پیوند > کد نقشه');
    });
});
