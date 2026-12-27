import { Locale } from '~/lib/i18n/Locale';
import type { Translator } from '~/lib/i18n/Translator';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const JUST_NOW = 5 * SECOND;
const PERCENT = 100;

const TAGS: Readonly<Record<Locale, string>> = {
    [Locale.Dutch]: 'nl-NL',
    [Locale.English]: 'en-US',
    [Locale.Persian]: 'fa-IR',
};

const HOUR_STYLES: Readonly<Record<Locale, '2-digit' | 'numeric'>> = {
    [Locale.Dutch]: '2-digit',
    [Locale.English]: 'numeric',
    [Locale.Persian]: '2-digit',
};

export interface Span {
    readonly end: number;
    readonly start: number;
}

export class LocaleFormat {
    readonly #counts: Intl.NumberFormat;
    readonly #plain: Intl.NumberFormat;
    readonly #t: Translator<'common.format'>;
    readonly #tag: string;
    readonly #timeStyle: Intl.DateTimeFormatOptions;

    constructor(locale: Locale, t: Translator<'common.format'>) {
        this.#t = t;
        this.#tag = TAGS[locale];
        this.#counts = new Intl.NumberFormat(this.#tag);
        this.#plain = new Intl.NumberFormat(this.#tag, { useGrouping: false });
        this.#timeStyle = {
            hour: HOUR_STYLES[locale],
            minute: '2-digit',
        };
    }

    #range({ end, start }: Span, digits: Intl.NumberFormat): string {
        return start === end
            ? digits.format(start)
            : this.#t('range', {
                  end: digits.format(end),
                  start: digits.format(start),
              });
    }

    count(value: number): string {
        return this.#counts.format(value);
    }

    countRange(span: Span): string {
        return this.#range(span, this.#counts);
    }

    dateTime(iso: string, now: number, timeZone?: string): string {
        const then = Date.parse(iso);
        const zone = timeZone === undefined ? {} : { timeZone };
        const inZone = (style: Intl.DateTimeFormatOptions) =>
            new Intl.DateTimeFormat(this.#tag, { ...style, ...zone });
        const years = inZone({ year: 'numeric' });
        const isThisYear = years.format(then) === years.format(now);
        const dates = inZone({
            day: 'numeric',
            month: 'short',
            ...(!isThisYear && { year: 'numeric' }),
        });
        return this.#t('dateTime', {
            date: dates.format(then),
            time: inZone(this.#timeStyle).format(then),
        });
    }

    number(value: number): string {
        return this.#plain.format(value);
    }

    pageRange(pages: Span): string {
        return pages.start === pages.end
            ? this.#t('page', { page: this.number(pages.start) })
            : this.#t('pages', { range: this.range(pages) });
    }

    percent(ratio: number): string {
        const rounded = Math.round(ratio * PERCENT);
        return rounded === 0 && ratio > 0
            ? this.#t('percentBelow', { value: this.number(1) })
            : this.#t('percent', { value: this.number(rounded) });
    }

    range(span: Span): string {
        return this.#range(span, this.#plain);
    }

    relativeTime(iso: string, now: number): string {
        const elapsed = now - Date.parse(iso);
        if (elapsed < JUST_NOW) return this.#t('justNow');
        if (elapsed < MINUTE) {
            return this.#t('secondsAgo', {
                value: this.number(Math.floor(elapsed / SECOND)),
            });
        }
        if (elapsed < HOUR) {
            return this.#t('minutesAgo', {
                value: this.number(Math.floor(elapsed / MINUTE)),
            });
        }
        if (elapsed >= DAY) return this.dateTime(iso, now);
        const hours = Math.floor(elapsed / HOUR);
        return this.#t('hoursAgo', {
            count: hours,
            value: this.number(hours),
        });
    }
}

export function relativeTimeSpan(iso: string, now: number): Span {
    const then = Date.parse(iso);
    const elapsed = now - then;
    if (elapsed < JUST_NOW) {
        return { end: then + JUST_NOW, start: Number.NEGATIVE_INFINITY };
    }
    if (elapsed < DAY) {
        const step = stepAfter(elapsed);
        const start = now - (elapsed % step);
        return { end: start + step, start };
    }
    return { end: Number.POSITIVE_INFINITY, start: then + DAY };
}

function stepAfter(elapsed: number): number {
    if (elapsed < MINUTE) return SECOND;
    return elapsed < HOUR ? MINUTE : HOUR;
}
