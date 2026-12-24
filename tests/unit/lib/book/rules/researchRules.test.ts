import { describe, expect, it } from 'vitest';

import { blockOf, type SourceBlock } from '~/lib/book/rules/blocks';
import {
    LeftoverTextRule,
    ResearchHeadingRule,
} from '~/lib/book/rules/researchRules';

const SEPARATOR = '—------------------------------';
const NOTE =
    'این نسخه از نظر چینش، متن و جمع‌بندی باغچه آماده است؛ کار باقی‌مانده فقط شماره‌گذاری است.';

function lines(blocks: readonly SourceBlock[]): string[] {
    return blocks.map((block) => block.lines.join('\n'));
}

function paragraphs(...texts: string[]): SourceBlock[] {
    return texts.map((text) => blockOf(text));
}

describe('LeftoverTextRule', () => {
    const rule = new LeftoverTextRule();

    it('turns every separator line into a thematic break', () => {
        const outcome = rule.apply(
            paragraphs(
                'یک',
                SEPARATOR,
                'دو',
                `**${SEPARATOR}**`,
                'سه',
                ' ـــــــــــ ',
                'چهار',
            ),
        );

        expect(lines(outcome.blocks)).toEqual([
            'یک',
            '---',
            'دو',
            '---',
            'سه',
            '---',
            'چهار',
        ]);
        expect(outcome.removed).toEqual([]);
    });

    it('drops pasted requests and leftover notes within three blocks after a separator', () => {
        const outcome = rule.apply(
            paragraphs(
                'متن نسخه اول',
                SEPARATOR,
                'این متن را با نگاه به باغچه بازنویسی کن',
                'ظاین نسخه، مطالعه را بازسازی می‌کند.',
                'متن نسخه دوم',
                'یک گلدان کوچک برای پنجره انتخاب کن.',
            ),
        );

        expect(lines(outcome.blocks)).toEqual([
            'متن نسخه اول',
            '---',
            'متن نسخه دوم',
            'یک گلدان کوچک برای پنجره انتخاب کن.',
        ]);
        expect(lines(outcome.removed)).toEqual([
            'این متن را با نگاه به باغچه بازنویسی کن',
            'ظاین نسخه، مطالعه را بازسازی می‌کند.',
        ]);
    });

    it('drops closing notes just before a separator or at the end of the document', () => {
        const outcome = rule.apply(
            paragraphs(
                'متن',
                NOTE,
                SEPARATOR,
                'متن دوم',
                'میانه',
                'میانه',
                'میانه',
                'میانه',
                NOTE,
            ),
        );

        expect(lines(outcome.blocks)).toEqual([
            'متن',
            '---',
            'متن دوم',
            'میانه',
            'میانه',
            'میانه',
            'میانه',
        ]);
        expect(outcome.removed).toHaveLength(2);
    });

    it('keeps notes in the middle of the text and the bare «این نسخه:» opener', () => {
        const blocks = paragraphs(
            'آغاز',
            'یک',
            'دو',
            'سه',
            'این نسخه سه گلدان تازه را اضافه می‌کند:',
            'چهار',
            'پنج',
            'شش',
            'هفت',
        );
        const opener = paragraphs(SEPARATOR, 'این نسخه:', 'عنوان سند');

        expect(rule.apply(blocks)).toEqual({ blocks, removed: [] });
        expect(lines(rule.apply(opener).blocks)).toEqual([
            '---',
            'این نسخه:',
            'عنوان سند',
        ]);
    });
});

describe('ResearchHeadingRule', () => {
    const rule = new ResearchHeadingRule();

    function rewrite(line: string): string[] {
        return lines(rule.apply([blockOf(line)]).blocks);
    }

    it('drops empty headings', () => {
        const outcome = rule.apply([blockOf('# ****'), blockOf('متن')]);

        expect(lines(outcome.blocks)).toEqual(['متن']);
        expect(lines(outcome.removed)).toEqual(['# ****']);
    });

    it.each([
        ['# **Stage Execution ≠ Research Closure.**'],
        ['## **رکورد تاریخی S2 موجود:**'],
        [
            '# **در این بخش سیاست‌ها، ساختارها و نهادهای مسئول اجرای اصلاحات در سطح ملی و استانی بررسی شده‌اند**',
        ],
    ])('bolds a sentence posing as a heading: %s', (line) => {
        expect(rewrite(line)).toEqual([
            `**${line.replace(/^#+ /u, '').replaceAll('**', '')}**`,
        ]);
    });

    it.each([
        [
            '### **RC14-S12 ـ Canonical Closure**',
            '# RC14-S12 ـ Canonical Closure',
        ],
        [
            '# **C10 ـ گلدان‌ها، خاک، سایه و نور پنجره**',
            '# C10 ـ گلدان‌ها، خاک، سایه و نور پنجره',
        ],
        ['## **P16-RC25 — RC25-S10**', '# P16-RC25 — RC25-S10'],
        ['## **خوشه ۱۰ ـ نسخه جدید**', '# خوشه ۱۰ ـ نسخه جدید'],
        ['## **مرحله ۱۲ـالف ـ آغاز اجرا**', '# مرحله ۱۲ـالف ـ آغاز اجرا'],
        ['## **UNIT 1A ـ Final Rendering**', '# UNIT 1A ـ Final Rendering'],
        ['## **بخش نخست ـ وضعیت اسناد**', '# بخش نخست ـ وضعیت اسناد'],
        ['## **بخش ۲ ـ مسیر آبیاری باغچه**', '# بخش ۲ ـ مسیر آبیاری باغچه'],
    ])('lifts the part title %s to level one', (line, expected) => {
        expect(rewrite(line)).toEqual([expected]);
    });

    it.each([
        ['## **P16-RC14**'],
        ['## **RC06-S14**'],
        ['# **C01**'],
        ['# **UNIT 4B**'],
        ['## **خوشه ۱۰**'],
        ['## **مرحله ۱۲**'],
        ['# **بخش نخست**'],
    ])('bolds the bare code %s, which names no part', (line) => {
        expect(rewrite(line)).toEqual([
            `**${line.replace(/^#+ /u, '').replaceAll('**', '')}**`,
        ]);
    });

    it.each([
        ['# **D = 4**'],
        ['# **C37 = CLOSED-B**'],
        ['# **COMPLETE-B ≠ LOCKED-B**'],
        ['# **C13↔C14 Boundary**'],
        ['# **P11 → D01**'],
        ['### **Final Ideal / Canonical Terminology**'],
    ])('bolds the formula %s', (line) => {
        expect(rewrite(line)).toEqual([
            `**${line.replace(/^#+ /u, '').replaceAll('**', '')}**`,
        ]);
    });

    it.each([
        ['# **۱. کارکرد این R2**', '## ۱. کارکرد این R2'],
        ['# **0) Scope**', '## 0) Scope'],
        ['# **۲ـ۱. شروط بازگشایی**', '### ۲ـ۱. شروط بازگشایی'],
        ['## **3.2 Evidence register**', '### 3.2 Evidence register'],
    ])('levels the numbered heading %s by its numbering', (line, expected) => {
        expect(rewrite(line)).toEqual([expected]);
    });

    it.each([
        ['### **LOCKED-B**'],
        ['# **PROP-0**'],
        ['# **Delete + Rebuild**'],
        ['### **حکم**'],
        ['## **نتیجه نهایی بازاعتبارسنجی**'],
        ['## **Therefore the lock holds today**'],
    ])('bolds the label or verdict %s', (line) => {
        expect(rewrite(line)).toEqual([
            `**${line.replace(/^#+ /u, '').replaceAll('**', '')}**`,
        ]);
    });

    it.each([
        [
            '# **Executive Verdict ـ حکم اجرایی**',
            '## Executive Verdict ـ حکم اجرایی',
        ],
        ['## **B1. Stage Execution States**', '### B1. Stage Execution States'],
        ['### **نتیجه‌گیری و پیشنهادها**', '#### نتیجه‌گیری و پیشنهادها'],
        ['#### **جزئیات بیشتر**', '#### جزئیات بیشتر'],
    ])(
        'keeps the heading %s one level lower, at most level four',
        (line, expected) => {
            expect(rewrite(line)).toEqual([expected]);
        },
    );

    it('leaves other blocks alone', () => {
        const blocks = paragraphs('متن', '> نقل‌قول', '- فهرست');

        expect(rule.apply(blocks)).toEqual({ blocks, removed: [] });
    });
});
