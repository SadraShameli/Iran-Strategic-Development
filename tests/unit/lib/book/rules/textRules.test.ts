import { describe, expect, it } from 'vitest';

import { blockOf } from '~/lib/book/rules/blocks';
import {
    EmptyHeaderTableRule,
    PersianLettersRule,
} from '~/lib/book/rules/textRules';

describe('EmptyHeaderTableRule', () => {
    const rule = new EmptyHeaderTableRule();

    it('promotes the first row of a table whose header is empty, without bold', () => {
        const table = blockOf(
            '|  |  |',
            '|---|---|',
            '| **هدف** | **شاخص** |',
            '| کیفیت | ۹۰٪ |',
        );

        expect(rule.apply([table])).toEqual({
            blocks: [blockOf('| هدف | شاخص |', '|---|---|', '| کیفیت | ۹۰٪ |')],
            removed: [],
        });
    });

    it('keeps an empty first cell in its own column', () => {
        const table = blockOf('||||', '|---|---|', '|| شاخص |', '| آب | ۱ |');

        expect(rule.apply([table]).blocks[0]?.lines[0]).toBe('|| شاخص |');
    });

    it('leaves tables with a header, short tables and other blocks alone', () => {
        const blocks = [
            blockOf('| الف | ب |', '|---|---|', '| ۱ | ۲ |'),
            blockOf('|  |', '|---|'),
            blockOf('متن'),
        ];

        expect(rule.apply(blocks).blocks).toEqual(blocks);
    });
});

describe('PersianLettersRule', () => {
    const rule = new PersianLettersRule();

    it('writes Persian ی and ک and composes decomposed letters', () => {
        expect(rule.apply([blockOf('كتاب علمي', 'آموزش')]).blocks).toEqual([
            blockOf('کتاب علمی', 'آموزش'),
        ]);
    });

    it('leaves fenced code untouched', () => {
        const code = blockOf('```', 'كد', '```');

        expect(rule.apply([code]).blocks).toEqual([code]);
    });
});
