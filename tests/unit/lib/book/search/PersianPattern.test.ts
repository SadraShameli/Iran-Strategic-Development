import { describe, expect, it } from 'vitest';

import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';

const ZWNJ = '\u{200C}';
const KASRA = '\u{650}';
const TATWEEL = '\u{640}';

function asJavaScript(typstRegex: string): RegExp {
    const isCaseless = typstRegex.startsWith('(?i)');
    const source = typstRegex
        .replace(/^\(\?i\)/u, '')
        .replaceAll(String.raw`\x{`, String.raw`\u{`);
    return new RegExp(source, isCaseless ? 'giu' : 'gu');
}

function found(
    query: string,
    text: string,
    mode = MatchMode.Substring,
): string[] {
    return text.match(pattern(query, mode).toRegExp()) ?? [];
}

function pattern(query: string, mode = MatchMode.Substring): PersianPattern {
    const compiled = PersianPattern.compile(query, mode);
    if (compiled === null) throw new Error(`no pattern for «${query}»`);
    return compiled;
}

describe('PersianPattern letter variants', () => {
    it.each([
        ['ی, ي and ى', 'یادگیری', 'يادگيرى'],
        ['ک and ك', 'کتاب', 'كتاب'],
        ['ه, ۀ and ة', 'خانه', 'خانۀ'],
        ['ه and ة', 'مدرسه', 'مدرسة'],
        ['ا and آ', 'اموزش', 'آموزش'],
        ['ا, أ and إ', 'اسلامی امر', 'إسلامی أمر'],
        ['و and ؤ', 'رویا', 'رؤیا'],
        ['Persian, Arabic and Latin digits', '۱۴۵۰', '1450 ١٤٥٠'],
    ])('treats %s as the same character', (_, query, text) => {
        expect(found(query, text).length).toBeGreaterThan(0);
        expect(found(text.split(' ', 1)[0] ?? '', query).length).toBe(1);
    });

    it('matches every digit script against every other', () => {
        expect(found('1450', 'سال ۱۴۵۰ و ١٤٥٠ و 1450')).toEqual([
            '۱۴۵۰',
            '١٤٥٠',
            '1450',
        ]);
    });
});

describe('PersianPattern ignorable characters', () => {
    it('ignores diacritics, tatweel and half-spaces between letters', () => {
        expect(found('آموزش', `آمُوزِش آم${TATWEEL}وزش آموزّش`)).toEqual([
            'آمُوزِش',
            `آم${TATWEEL}وزش`,
            'آموزّش',
        ]);
        expect(found('آمُوزِش', 'آموزش')).toEqual(['آموزش']);
        expect(found('میشود', `می${ZWNJ}شود`)).toEqual([`می${ZWNJ}شود`]);
        expect(found('خانۀ', 'خانهٔ')).toEqual(['خانه']);
    });

    it('lets a space or a half-space in the query stand for a space, a half-space or nothing', () => {
        const text = `دانش آموز، دانش${ZWNJ}آموز و دانشآموز`;

        for (const query of ['دانش آموز', `دانش${ZWNJ}آموز`]) {
            expect(found(query, text)).toEqual([
                'دانش آموز',
                `دانش${ZWNJ}آموز`,
                'دانشآموز',
            ]);
        }
        expect(found('دانشآموز', text)).toEqual([
            `دانش${ZWNJ}آموز`,
            'دانشآموز',
        ]);
        expect(found('وبا', 'و با')).toEqual([]);
    });

    it('ignores spaces and half-spaces around the query', () => {
        expect(pattern(` ${ZWNJ}آموزش  `).toRegExp().source).toBe(
            pattern('آموزش').toRegExp().source,
        );
    });

    it('has no pattern for a query without anything to look for', () => {
        for (const query of ['', ' '.repeat(3), ZWNJ, KASRA, `${TATWEEL} `]) {
            expect(PersianPattern.compile(query, MatchMode.Substring)).toBe(
                null,
            );
            expect(PersianPattern.compile(query, MatchMode.WholeWord)).toBe(
                null,
            );
        }
        expect(PersianPattern.compile('  ', MatchMode.Exact)).toBe(null);
        expect(found(ZWNJ, `می${ZWNJ}شود`, MatchMode.Exact)).toEqual([ZWNJ]);
    });
});

describe('PersianPattern modes', () => {
    it('finds a substring anywhere, also inside a word', () => {
        expect(found('موز', 'آموزش و بازآموزی')).toEqual(['موز', 'موز']);
    });

    it('ignores Latin case outside exact mode', () => {
        expect(found('pisa', 'PISA و Pisa')).toEqual(['PISA', 'Pisa']);
        expect(found('PISA', 'pisa', MatchMode.WholeWord)).toEqual(['pisa']);
    });

    it('matches whole words only, with half-spaces and punctuation as borders', () => {
        const text = `آموزش و «آموزش» آموزش${ZWNJ}ها آموزشِ آموزشی آموزشِی بازآموزش آموزش2`;

        expect(found('اموزش', text, MatchMode.WholeWord)).toEqual([
            'آموزش',
            'آموزش',
            'آموزش',
            'آموزش',
        ]);
    });

    it('matches exactly what was typed in exact mode', () => {
        expect(found('كتاب', 'کتاب', MatchMode.Exact)).toEqual([]);
        expect(found('آموزش', 'اموزش', MatchMode.Exact)).toEqual([]);
        expect(found('PISA', 'pisa PISA', MatchMode.Exact)).toEqual(['PISA']);
        expect(found('گل سرخ', 'گل\nسرخ', MatchMode.Exact)).toEqual([
            'گل\nسرخ',
        ]);
        expect(found('موز', 'آموزش', MatchMode.Exact)).toEqual(['موز']);
        expect(
            found('دانش آموز', `دانش${ZWNJ}آموز دانش  آموز`, MatchMode.Exact),
        ).toEqual([]);
    });

    it('treats regular expression syntax as plain text in every mode', () => {
        for (const mode of Object.values(MatchMode)) {
            expect(found('a.b', 'axb a.b', mode)).toEqual(['a.b']);
            expect(found('(الف)', 'الف (الف)', mode)).toEqual(['(الف)']);
            expect(
                found(String.raw`[\d]+$`, String.raw`1 [\d]+$`, mode),
            ).toEqual([String.raw`[\d]+$`]);
        }
    });
});

describe('PersianPattern for Typst', () => {
    it('widens every match to whole words, so letter shapes never change', () => {
        const typst = pattern('موز').toTypstRegex();

        expect(typst.startsWith('(?i)')).toBe(true);
        expect(typst).not.toContain(String.raw`\u{`);
        expect('آموزش و بازآموزی، موز'.match(asJavaScript(typst))).toEqual([
            'آموزش',
            'بازآموزی',
            'موز',
        ]);
    });

    it('widens multi-word matches too', () => {
        const typst = asJavaScript(pattern('نظام آموزش').toTypstRegex());

        expect('نظام آموزشی کشور'.match(typst)).toEqual(['نظام آموزشی']);
    });

    it('keeps Latin case and Persian letters literal in exact mode', () => {
        const typst = pattern('PISA', MatchMode.Exact).toTypstRegex();

        expect(typst.startsWith('(?i)')).toBe(false);
        expect('pisa PISAها'.match(asJavaScript(typst))).toEqual(['PISAها']);
    });

    it('gives a whole-word check only in whole-word mode', () => {
        expect(pattern('آموزش').toTypstWordRegex()).toBeNull();
        expect(pattern('آموزش', MatchMode.Exact).toTypstWordRegex()).toBeNull();

        const check = pattern('اموزش', MatchMode.WholeWord).toTypstWordRegex();
        if (check === null) throw new Error('expected a whole-word check');
        const isWholeWord = (word: string): boolean =>
            asJavaScript(check).test(word);

        expect(isWholeWord('آموزش')).toBe(true);
        expect(isWholeWord('آموزشِ')).toBe(true);
        expect(isWholeWord('آموزشی')).toBe(false);
        expect(isWholeWord('بازآموزش')).toBe(false);
    });
});
