import { describe, expect, it } from 'vitest';

import { BookCheckCode } from '~/lib/book/checks/bookCheckCodes';
import { problemSpans } from '~/lib/book/editing/problemSpans';

function marked(
    line: string,
    code: BookCheckCode,
    values?: Record<string, number | string>,
): string[] {
    return problemSpans(
        { code, ...(values && { detail: { values, variant: 'any' } }) },
        line,
    ).map(({ from, to }) => line.slice(from, to));
}

describe('the words a warning is about', () => {
    it('are the words that name a chapter, however they are spaced', () => {
        const line = 'در فصل  اول ، نظام را بررسی کردیم؛ فصل اولیه نیست.';

        expect(
            marked(line, BookCheckCode.ChapterReference, {
                now: 'فصل نخست',
                reference: 'فصل اول',
            }),
        ).toEqual(['فصل  اول']);
        expect(
            marked('فصل 12 را ببینید', BookCheckCode.ChapterReference, {
                number: 12,
                reference: 'فصل ۱۲',
            }),
        ).toEqual(['فصل 12']);
    });

    it('are the whole words with an Arabic letter, a tag or an emoji', () => {
        expect(
            marked('این كتاب عربي است', BookCheckCode.ArabicLetters),
        ).toEqual(['كتاب', 'عربي']);
        expect(marked('یک <b>دو</b>', BookCheckCode.RawHtml)).toEqual([
            '<b>',
            '</b>',
        ]);
        expect(marked('خوب 😀 است', BookCheckCode.Emoji)).toEqual(['😀']);
    });

    it('are none when the warning is about the whole line', () => {
        expect(marked('## عنوان', BookCheckCode.SingleChapterHeading)).toEqual(
            [],
        );
    });
});
