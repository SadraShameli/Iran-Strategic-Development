import { describe, expect, it } from 'vitest';

import { signOnTheLeft } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { LocaleFormat, relativeTimeSpan } from '~/lib/i18n/LocaleFormat';
import { textIn } from '~/lib/i18n/textIn';

const NOW = Date.parse('2026-10-10T08:00:00.000Z');

const dutch = new LocaleFormat(
    Locale.Dutch,
    textIn(Locale.Dutch, 'common.format'),
);
const english = new LocaleFormat(
    Locale.English,
    textIn(Locale.English, 'common.format'),
);
const persian = new LocaleFormat(
    Locale.Persian,
    textIn(Locale.Persian, 'common.format'),
);

function show(format: LocaleFormat, iso: string, now = NOW): string {
    return format.dateTime(iso, now, 'UTC');
}

describe('counts', () => {
    it('group thousands in the digits of the language', () => {
        expect(english.count(12_000)).toBe('12,000');
        expect(english.count(0)).toBe('0');
        expect(dutch.count(12_000)).toBe('12.000');
        expect(persian.count(12_000)).toBe('۱۲٬۰۰۰');
    });

    it('leave page numbers ungrouped', () => {
        expect(english.number(1404)).toBe('1404');
        expect(persian.number(1404)).toBe('۱۴۰۴');
    });
});

describe('dates', () => {
    it('leave out the year of today and the zero before an English hour', () => {
        expect(show(english, '2026-10-09T01:30:00Z')).toBe('Oct 9, 1:30 AM');
        expect(show(dutch, '2026-10-09T01:30:00Z')).toBe('9 okt, 01:30');
        expect(show(persian, '2026-10-09T01:30:00Z')).toBe('۱۷ مهر، ۰۱:۳۰');
    });

    it('show the year of another year', () => {
        expect(show(english, '2025-10-09T01:30:00Z')).toBe(
            'Oct 9, 2025, 1:30 AM',
        );
        expect(show(dutch, '2025-10-09T01:30:00Z')).toBe('9 okt 2025, 01:30');
        expect(show(persian, '2025-10-09T01:30:00Z')).toBe(
            '۱۷ مهر ۱۴۰۴، ۰۱:۳۰',
        );
    });

    it('count the year in the calendar of the reader', () => {
        const winter = '2026-02-10T12:00:00Z';
        const december = Date.parse('2026-12-25T12:00:00Z');
        expect(show(english, winter, december)).toBe('Feb 10, 12:00 PM');
        expect(show(persian, winter, december)).toContain('۱۴۰۴');

        const january = Date.parse('2027-01-05T12:00:00Z');
        expect(show(english, '2026-12-25T12:00:00Z', january)).toContain(
            '2026',
        );
        expect(show(persian, '2026-12-25T12:00:00Z', january)).not.toContain(
            '۱۴۰۵',
        );
    });

    it('count the year in the time zone of the reader', () => {
        const midnight = Date.parse('2027-01-01T00:30:00Z');
        const iso = '2026-12-31T23:30:00Z';
        expect(english.dateTime(iso, midnight, 'UTC')).toContain('2026');
        expect(
            english.dateTime(iso, midnight, 'Europe/Amsterdam'),
        ).not.toContain('2026');
    });
});

describe('percentages', () => {
    it('put the Persian sign on the left of the digits', () => {
        expect(english.percent(1.25)).toBe('125%');
        expect(dutch.percent(0.666)).toBe('67%');
        expect(persian.percent(1.25)).toBe(signOnTheLeft('۱۲۵', '٪'));
    });
});

describe('a share too small to round', () => {
    it('is less than one percent and never zero', () => {
        expect(english.percent(0.004)).toBe('less than 1%');
        expect(dutch.percent(0.004)).toBe('minder dan 1%');
        expect(persian.percent(0.004)).toBe(
            `کمتر از ${signOnTheLeft('۱', '٪')}`,
        );
        expect(english.percent(0)).toBe('0%');
    });
});

describe('relative times', () => {
    it.each([
        ['2026-10-10T07:59:58.000Z', 'just now', 'همین حالا', 'zojuist'],
        [
            '2026-10-10T07:59:48.000Z',
            '12 sec ago',
            '۱۲ ثانیه پیش',
            '12 sec. geleden',
        ],
        [
            '2026-10-10T07:55:00.000Z',
            '5 min ago',
            '۵ دقیقه پیش',
            '5 min. geleden',
        ],
        [
            '2026-10-10T05:00:00.000Z',
            '3 hours ago',
            '۳ ساعت پیش',
            '3 uur geleden',
        ],
        [
            '2026-10-10T07:00:00.000Z',
            '1 hour ago',
            '۱ ساعت پیش',
            '1 uur geleden',
        ],
        ['2026-10-10T08:00:03.000Z', 'just now', 'همین حالا', 'zojuist'],
    ])('describe %s', (iso, inEnglish, inPersian, inDutch) => {
        expect(dutch.relativeTime(iso, NOW)).toBe(inDutch);
        expect(english.relativeTime(iso, NOW)).toBe(inEnglish);
        expect(persian.relativeTime(iso, NOW)).toBe(inPersian);
    });

    it('fall back to a date after a day', () => {
        const iso = '2026-10-07T08:00:00.000Z';
        for (const format of [dutch, english, persian]) {
            expect(format.relativeTime(iso, NOW)).toBe(
                format.dateTime(iso, NOW),
            );
        }
    });
});

describe('the span in which a relative time stays the same', () => {
    const SECOND = 1000;
    const MINUTE = 60 * SECOND;
    const HOUR = 60 * MINUTE;
    const iso = new Date(NOW).toISOString();
    const textAt = (elapsed: number) =>
        english.relativeTime(iso, NOW + elapsed);

    it.each([
        ['a time that is still to come', -3 * SECOND],
        ['just now', 2 * SECOND],
        ['seconds', 12 * SECOND + 300],
        ['the last second of a minute', 59 * SECOND + 999],
        ['minutes', 5 * MINUTE + 40 * SECOND],
        ['the last minute of an hour', 59 * MINUTE + 59 * SECOND],
        ['hours', 3 * HOUR + 20 * MINUTE],
        ['the last hour of a day', 23 * HOUR + 59 * MINUTE],
    ])('ends when the text changes: %s', (_, elapsed) => {
        const { end, start } = relativeTimeSpan(iso, NOW + elapsed);
        const last = end - NOW - 1;

        expect(textAt(Math.max(start - NOW, elapsed - HOUR))).toBe(
            textAt(elapsed),
        );
        expect(textAt(last)).toBe(textAt(elapsed));
        expect(textAt(last + 1)).not.toBe(textAt(elapsed));
    });

    it('has no end once the text is a date', () => {
        expect(relativeTimeSpan(iso, NOW + 25 * HOUR)).toEqual({
            end: Number.POSITIVE_INFINITY,
            start: NOW + 24 * HOUR,
        });
    });
});

describe('ranges', () => {
    it('are written with a word', () => {
        const span = { end: 1480, start: 5 };
        expect(english.range(span)).toBe('5 to 1480');
        expect(dutch.range(span)).toBe('5 t/m 1480');
        expect(persian.range(span)).toBe('۵ تا ۱۴۸۰');
        expect(english.countRange(span)).toBe('5 to 1,480');
    });

    it('show one number when both ends are the same', () => {
        expect(english.range({ end: 12, start: 12 })).toBe('12');
        expect(persian.countRange({ end: 0, start: 0 })).toBe('۰');
    });

    it('name one page or a span of pages', () => {
        expect(english.pageRange({ end: 12, start: 12 })).toBe('p. 12');
        expect(english.pageRange({ end: 60, start: 12 })).toBe('pp. 12 to 60');
        expect(dutch.pageRange({ end: 60, start: 12 })).toBe('p. 12 t/m 60');
        expect(persian.pageRange({ end: 60, start: 12 })).toBe('ص ۱۲ تا ۶۰');
    });
});
