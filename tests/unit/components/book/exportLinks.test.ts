import { describe, expect, it } from 'vitest';

import { exportLinks, pageRangeHref } from '~/components/book/exportLinks';
import { Locale } from '~/lib/i18n/Locale';
import { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { textIn } from '~/lib/i18n/textIn';

import { sampleSnapshot } from '../fixtures';

const snapshot = sampleSnapshot();

function linksOn(page: number, locale: Locale = Locale.English) {
    const { format, t } = wording(locale);
    return exportLinks(snapshot, page, t, format);
}

function wording(locale: Locale) {
    return {
        format: new LocaleFormat(locale, textIn(locale, 'common.format')),
        t: textIn(locale, 'book'),
    };
}

describe('exportLinks', () => {
    it('labels the same links in Persian', () => {
        expect(linksOn(30, Locale.Persian).map(({ label }) => label)).toEqual([
            'این فصل (ص ۱۲ تا ۳۹)',
            'این صفحه (ص ۳۰)',
        ]);
        expect(linksOn(30, Locale.Persian).map(({ href }) => href)).toEqual(
            linksOn(30).map(({ href }) => href),
        );
    });

    it('exports the chapter and the page being read', () => {
        expect(linksOn(30)).toEqual([
            {
                fileName: '',
                href: '/api/book/export?chapter=6',
                label: 'This chapter (pp. 12–39)',
            },
            {
                fileName: '',
                href: '/api/book/export?pages=30-30',
                label: 'This page (p. 30)',
            },
        ]);
    });

    it('exports a note by its number, and chapter zero too', () => {
        expect(linksOn(11)[0]?.href).toBe('/api/book/export?note=1');
        expect(linksOn(1)[0]?.href).toBe('/api/book/export?chapter=0');
    });
});

describe('pageRangeHref', () => {
    it('keeps the book page numbers and orders the range', () => {
        expect(pageRangeHref(37, 58)).toBe('/api/book/export?pages=37-58');
        expect(pageRangeHref(58, 37)).toBe('/api/book/export?pages=37-58');
    });
});
