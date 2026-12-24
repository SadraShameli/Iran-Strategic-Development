import { describe, expect, it } from 'vitest';

import { detectParts } from '~/lib/book/corpus/detectParts';

const WORDS = Array.from({ length: 40 }, (_, index) => `واژه${index}`).join(
    ' ',
);
const OPENING = `${WORDS.slice(0, 60).trimEnd()}…`;

function body(...blocks: string[]): string {
    return `${blocks.join('\n\n')}\n`;
}

describe('detectParts', () => {
    it('starts a part at each separator and gives it the first heading after it', () => {
        const parts = detectParts(
            body(WORDS, '---', '## نسخه دوم', WORDS, '---', WORDS),
        );

        expect(parts).toEqual([
            { end: 1, start: 1, title: OPENING, words: 40 },
            { end: 7, start: 3, title: 'نسخه دوم', words: 40 },
            { end: 11, start: 9, title: OPENING, words: 40 },
        ]);
    });

    it('starts a part at every code title and at chapter headings', () => {
        const parts = detectParts(
            body(
                '# C01',
                WORDS,
                '# C02 ـ مرز',
                WORDS,
                '# فصل ششم: پشت‌بام',
                WORDS,
            ),
        );

        expect(parts.map((part) => [part.start, part.title])).toEqual([
            [1, 'C01'],
            [5, 'C02 ـ مرز'],
            [9, 'فصل ششم: پشت‌بام'],
        ]);
    });

    it('keeps a numbered series of part titles together until its numbering restarts', () => {
        const parts = detectParts(
            body(
                WORDS,
                '# بخش نخست',
                WORDS,
                '# بخش دوم',
                WORDS,
                '# بخش نخست ـ بررسی گلدان',
                WORDS,
                '# مرحله ۱۲ـالف ـ آغاز',
                WORDS,
                '# مرحله ۱۲ـب ـ ادامه',
                WORDS,
            ),
        );

        expect(parts.map((part) => [part.start, part.end, part.title])).toEqual(
            [
                [1, 9, 'بخش نخست'],
                [11, 21, 'بخش نخست ـ بررسی گلدان'],
            ],
        );
    });

    it('starts a new part when numbered sections start again at one', () => {
        const parts = detectParts(
            body('## ۱. هدف', WORDS, '## ۲. روش', WORDS, '## ۱. هدف', WORDS),
        );

        expect(parts.map((part) => part.start)).toEqual([1, 9]);
    });

    it('merges a title-only part into the next one', () => {
        const parts = detectParts(
            body('# P16-RC06', '# RC06-S14', WORDS, '---', '# P16-RC06', WORDS),
        );

        expect(parts.map((part) => [part.start, part.end, part.title])).toEqual(
            [
                [1, 5, 'P16-RC06 · RC06-S14'],
                [7, 11, 'P16-RC06'],
            ],
        );
    });

    it('starts a part only at a standalone --- separator', () => {
        const parts = detectParts(
            body(WORDS, '***', WORDS, 'عنوان\n---', WORDS, '---', WORDS),
        );

        expect(parts).toEqual([
            { end: 10, start: 1, title: 'عنوان', words: 120 },
            { end: 14, start: 12, title: OPENING, words: 40 },
        ]);
    });

    it('finds no parts in an empty body', () => {
        expect(detectParts('')).toEqual([]);
    });
});
