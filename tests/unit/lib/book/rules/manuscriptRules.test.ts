import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { blockOf, type SourceBlock } from '~/lib/book/rules/blocks';
import {
    ManuscriptHeadingRule,
    ManuscriptMetaRule,
} from '~/lib/book/rules/manuscriptRules';
import { cleanDocument } from '~/lib/book/rules/rulesByKind';

const SEPARATOR = '—---------------------------------';

function lines(blocks: readonly SourceBlock[]): string[] {
    return blocks.map((block) => block.lines.join('\n'));
}

describe('ManuscriptMetaRule', () => {
    const rule = new ManuscriptMetaRule();

    it('drops separators, leftover notes and empty blocks', () => {
        const outcome = rule.apply([
            blockOf('# **آغاز فصل**'),
            blockOf(SEPARATOR),
            blockOf(`**${SEPARATOR}**`),
            blockOf('این نسخه، **نسخه ارتقایافته** است.'),
            blockOf('. **این نسخه از نظر چینش** آماده است.'),
            blockOf('**.**'),
            blockOf('متن فصل.'),
        ]);

        expect(lines(outcome.blocks)).toEqual(['# **آغاز فصل**', 'متن فصل.']);
        expect(outcome.removed).toHaveLength(5);
    });

    it('removes only the pasted requests, notes and text after a separator that precede a chapter heading', () => {
        const outcome = rule.apply([
            blockOf('## **بیانیه**'),
            blockOf('پایان فصل ششم.'),
            blockOf(SEPARATOR),
            blockOf('در نوشته بالا، فصل ششم گلدان را خوب معرفی می‌کند.'),
            blockOf('فصل هفتم را با نگاه به باغچه بازتعریف کن'),
            blockOf('# **فصل هفتم**'),
            blockOf('# **برداشت محصول**'),
            blockOf('متن آخر'),
            blockOf('این نسخه، فصل هفتم را کامل می‌کند.'),
            blockOf('## **پپفصل هشتم**'),
        ]);

        expect(lines(outcome.blocks)).toEqual([
            '## **بیانیه**',
            'پایان فصل ششم.',
            '# **فصل هفتم**',
            '# **برداشت محصول**',
            'متن آخر',
            '## **پپفصل هشتم**',
        ]);
        expect(lines(outcome.removed)).toEqual([
            SEPARATOR,
            'در نوشته بالا، فصل ششم گلدان را خوب معرفی می‌کند.',
            'فصل هفتم را با نگاه به باغچه بازتعریف کن',
            'این نسخه، فصل هفتم را کامل می‌کند.',
        ]);
    });

    it('keeps text before a chapter that a heading or quote ends', () => {
        const blocks = [blockOf('## **پایان**'), blockOf('# **فصل نهم**')];

        expect(rule.apply(blocks)).toEqual({ blocks, removed: [] });
    });
});

describe('ManuscriptHeadingRule', () => {
    const rule = new ManuscriptHeadingRule();

    function rewritten(...blocks: SourceBlock[]): string[] {
        return lines(rule.apply(blocks).blocks);
    }

    it('merges a chapter marker with the title after it and bolds the subtitles that follow', () => {
        const outcome = rule.apply([
            blockOf('# **پپفصل ششم**'),
            blockOf('# **پشت‌بام خانه کاشی**'),
            blockOf('## **آبیاری به‌عنوان کار روزانه**'),
            blockOf('### **باغچه‌ای کوچک**'),
            blockOf('# **آغاز فصل**'),
        ]);

        expect(lines(outcome.blocks)).toEqual([
            '# فصل ششم: پشت‌بام خانه کاشی',
            '**آبیاری به‌عنوان کار روزانه**',
            '**باغچه‌ای کوچک**',
            '## آغاز فصل',
        ]);
        expect(outcome.removed).toEqual([]);
    });

    it('merges a short label with the higher-level title after it', () => {
        expect(
            rewritten(blockOf('## **بخش دوم**'), blockOf('# **مقصد باغبان**')),
        ).toEqual(['### بخش دوم: مقصد باغبان']);
    });

    it('merges an ordinal label with a title at the same level', () => {
        expect(
            rewritten(blockOf('# **اصل نخست**'), blockOf('# **صبر باغبان**')),
        ).toEqual(['## اصل نخست: صبر باغبان']);
    });

    it('keeps a numbered or long label as its own heading', () => {
        expect(
            rewritten(
                blockOf('## **۱. مقدمه**'),
                blockOf('# **عنوان**'),
                blockOf('## **یک برچسب بیش از سه واژه**'),
                blockOf('# **عنوان دیگر**'),
            ),
        ).toEqual([
            '### ۱. مقدمه',
            '## عنوان',
            '### یک برچسب بیش از سه واژه',
            '## عنوان دیگر',
        ]);
    });

    it('turns formula headings, and the heading before one, into bold lines', () => {
        expect(
            rewritten(
                blockOf('## **بذر سالم**'),
                blockOf('## **= خاک خوب**'),
                blockOf('## **+ آب کافی**'),
                blockOf('متن'),
            ),
        ).toEqual(['**بذر سالم**', '**= خاک خوب**', '**+ آب کافی**', 'متن']);
    });

    it('shifts other headings one level down, at most to level six', () => {
        expect(
            rewritten(
                blockOf('# **الف**'),
                blockOf('متن'),
                blockOf('###### **ب**'),
            ),
        ).toEqual(['## الف', 'متن', '###### ب']);
    });
});

describe('manuscript rules on the «جلد اول» excerpt', () => {
    it('keep the preface and transition prose that comes before the chapter headings', async () => {
        const excerpt = await readFile(
            path.join(
                import.meta.dirname,
                '../../../../fixtures/volumeOneExcerpt.md',
            ),
            'utf8',
        );

        const { body, removed } = cleanDocument(
            excerpt,
            DocumentKind.Manuscript,
        );

        expect(removed).toBe(0);
        for (const sentence of [
            'حالا نوبت آب‌پاش است',
            'باغبان‌هایی که با آب کم باغ ساخته‌اند',
            'نرگس گل‌ها را نخست در دفترچه می‌کارد',
            'بذر امسال، سبزی سال آینده است.',
            'سرانجام بوی ریحان به کوچه می‌رسد.',
        ]) {
            expect(body).toContain(sentence);
        }
        expect(body).toContain('# فصل اول: گلدان نخست پروانه');
    });
});
