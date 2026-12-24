import { describe, expect, it } from 'vitest';

import { Locale } from '~/lib/i18n/Locale';
import { LocaleFormat } from '~/lib/i18n/LocaleFormat';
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
    it("show a date and time in the reader's time zone", () => {
        expect(english.dateTime('2026-10-09T10:30:00Z', 'UTC')).toBe(
            'Oct 9, 2026, 10:30 AM',
        );
        expect(dutch.dateTime('2026-10-09T10:30:00Z', 'UTC')).toBe(
            '9 okt 2026, 10:30',
        );
        expect(persian.dateTime('2026-10-09T10:30:00Z', 'UTC')).toContain(
            '۱۴۰۵',
        );
    });
});

describe('durations', () => {
    it('show milliseconds under a second and seconds above', () => {
        expect(english.duration(64)).toBe('64 ms');
        expect(english.duration(999)).toBe('999 ms');
        expect(english.duration(1250)).toBe('1.3 s');
        expect(english.duration(14_000)).toBe('14 s');
        expect(dutch.duration(1250)).toBe('1,3 s');
        expect(persian.duration(14_000)).toBe('۱۴ ثانیه');
    });
});

describe('relative times', () => {
    it.each([
        ['2026-10-10T07:59:58.000Z', 'just now', 'همین حالا', 'zojuist'],
        [
            '2026-10-10T07:59:48.000Z',
            '12s ago',
            '۱۲ ثانیه پیش',
            '12 sec. geleden',
        ],
        ['2026-10-10T07:55:00.000Z', '5m ago', '۵ دقیقه پیش', '5 min. geleden'],
        ['2026-10-10T05:00:00.000Z', '3h ago', '۳ ساعت پیش', '3 uur geleden'],
        ['2026-10-10T08:00:03.000Z', 'just now', 'همین حالا', 'zojuist'],
    ])('describe %s', (iso, inEnglish, inPersian, inDutch) => {
        expect(dutch.relativeTime(iso, NOW)).toBe(inDutch);
        expect(english.relativeTime(iso, NOW)).toBe(inEnglish);
        expect(persian.relativeTime(iso, NOW)).toBe(inPersian);
    });

    it('fall back to a date after a day', () => {
        expect(english.relativeTime('2026-10-07T08:00:00.000Z', NOW)).toMatch(
            /Oct 7/u,
        );
    });
});

describe('page ranges', () => {
    it('show a single page or a span', () => {
        expect(english.pageRange({ end: 12, start: 12 })).toBe('p. 12');
        expect(english.pageRange({ end: 60, start: 12 })).toBe('pp. 12–60');
        expect(dutch.pageRange({ end: 60, start: 12 })).toBe('p. 12–60');
        expect(persian.pageRange({ end: 60, start: 12 })).toBe('ص ۱۲ تا ۶۰');
    });
});
