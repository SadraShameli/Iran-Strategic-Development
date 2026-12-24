import { describe, expect, it } from 'vitest';

import { findLeftovers, isSeparator, snippet } from '~/lib/book/corpus/signals';

const SEPARATOR = '—-------------------------------------------------';
const PROMPT =
    'با نگاه به باغ‌های کویری و جنگلی این نوشته را مرتب کن دو گلدان باید در آن پررنگ‌تر دیده شوند';
const STUDENT_ACTIVITY = 'یک گلدان کوچک برای پنجره انتخاب کن.';
const NOTE =
    'این نسخه، نسخه بازنویسی‌شده و کوتاه فصل ششم است: هر دو گلدان بزرگ در آن مانده‌اند';

describe('isSeparator', () => {
    it.each([SEPARATOR, '-----', '**----------**', ' ـــــــــ ', '—–—–—'])(
        'accepts the separator line %j',
        (line) => {
            expect(isSeparator(line)).toBe(true);
        },
    );

    it.each(['----', '- - - - -', 'متن -----', '', '*****'])(
        'rejects %j',
        (line) => {
            expect(isSeparator(line)).toBe(false);
        },
    );
});

describe('findLeftovers', () => {
    it('counts an imperative only within three paragraphs after a separator', () => {
        const leftovers = findLeftovers([
            SEPARATOR,
            'مقدمه',
            'فصل هفتم را با نگاه به گلدان های همسایه دوباره مرتب کن',
            SEPARATOR,
            'یک',
            'دو',
            'سه',
            'این بخش را بازنویسی کن',
        ]);

        expect(leftovers.pasted.count).toBe(1);
        expect(leftovers.pasted.samples).toEqual([
            'فصل هفتم را با نگاه به گلدان های همسایه دوباره مرتب کن',
        ]);
    });

    it('does not count a bare imperative such as a student activity', () => {
        const leftovers = findLeftovers([
            'فعالیت کلاسی',
            STUDENT_ACTIVITY,
            'این فصل گلدان را معرفی می‌کند.',
        ]);

        expect(leftovers.pasted).toEqual({ count: 0, samples: [] });
    });

    it('does not take verbs that only end like an imperative for prompts', () => {
        const leftovers = findLeftovers([
            SEPARATOR,
            'این فصل گلدان را معرفی می‌کند و زمان آبیاری را نشان می‌دهد.',
            'نسخه اولیه',
        ]);

        expect(leftovers.pasted.count).toBe(0);
    });

    it('counts notes that start with «این نسخه», even after a stray letter', () => {
        const leftovers = findLeftovers([
            NOTE,
            'ظاین نسخه، یادداشت گلدان را در پایان همان فصل بازسازی می‌کند.',
            'از این نسخه گلدان‌ها جدا آبیاری می‌شوند:',
            'این نسخه:',
        ]);

        expect(leftovers.notes.count).toBe(3);
        expect(leftovers.notes.samples[1]).toBe(
            'ظاین نسخه، یادداشت گلدان را در پایان همان فصل بازسازی می‌کند.',
        );
    });

    it('keeps only distinct samples but counts every occurrence', () => {
        const leftovers = findLeftovers([
            'این نسخه:',
            'این نسخه:',
            'این نسخه:',
            NOTE,
        ]);

        expect(leftovers.notes).toEqual({
            count: 4,
            samples: ['این نسخه:', NOTE],
        });
    });

    it('keeps at most three shortened samples of each kind', () => {
        const leftovers = findLeftovers([
            SEPARATOR,
            `یک: ${PROMPT}`,
            `دو: ${PROMPT} ${PROMPT}`,
            `سه: ${PROMPT}`,
            SEPARATOR,
            `چهار: ${PROMPT}`,
            `${NOTE} یک`,
            `${NOTE} دو`,
            `${NOTE} سه`,
            `${NOTE} چهار`,
        ]);

        expect(leftovers.pasted.count).toBe(4);
        expect(leftovers.pasted.samples).toHaveLength(3);
        expect(leftovers.notes.count).toBe(4);
        expect(leftovers.notes.samples).toHaveLength(3);
        for (const sample of leftovers.pasted.samples) {
            expect(Array.from(sample).length).toBeLessThanOrEqual(91);
        }
    });
});

describe('snippet', () => {
    it('keeps short text as it is', () => {
        expect(snippet('فصل ششم', 20)).toBe('فصل ششم');
    });

    it('cuts long text at a character boundary and marks the cut', () => {
        expect(snippet('abcdefghij', 4)).toBe('abcd…');
        expect(snippet('😀😀😀', 2)).toBe('😀😀…');
    });
});
