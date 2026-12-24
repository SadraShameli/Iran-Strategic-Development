import type { PageSpan } from '~/lib/book/snapshot';
import type { Translator } from '~/lib/i18n/Translator';

import { Locale } from '~/lib/i18n/Locale';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const JUST_NOW = 5 * SECOND;

const TAGS: Readonly<Record<Locale, string>> = {
    [Locale.Dutch]: 'nl-NL',
    [Locale.English]: 'en-US',
    [Locale.Persian]: 'fa-IR',
};

export class LocaleFormat {
    readonly #counts: Intl.NumberFormat;
    readonly #dates: Intl.DateTimeFormat;
    readonly #plain: Intl.NumberFormat;
    readonly #seconds: Intl.NumberFormat;
    readonly #t: Translator<'common.format'>;
    readonly #tag: string;

    constructor(locale: Locale, t: Translator<'common.format'>) {
        this.#t = t;
        this.#tag = TAGS[locale];
        this.#counts = new Intl.NumberFormat(this.#tag);
        this.#plain = new Intl.NumberFormat(this.#tag, { useGrouping: false });
        this.#seconds = new Intl.NumberFormat(this.#tag, {
            maximumFractionDigits: 1,
        });
        this.#dates = new Intl.DateTimeFormat(this.#tag, {
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            month: 'short',
        });
    }

    #ago(elapsed: number, unit: number): string {
        return this.number(Math.floor(elapsed / unit));
    }

    count(value: number): string {
        return this.#counts.format(value);
    }

    dateTime(iso: string, timeZone?: string): string {
        return new Intl.DateTimeFormat(this.#tag, {
            dateStyle: 'medium',
            timeStyle: 'short',
            ...(timeZone !== undefined && { timeZone }),
        }).format(Date.parse(iso));
    }

    duration(ms: number): string {
        if (ms < SECOND) {
            return this.#t('milliseconds', {
                value: this.#plain.format(Math.round(ms)),
            });
        }
        const value = ms / SECOND;
        return this.#t('seconds', {
            value: this.#seconds.format(
                value >= 10 ? Math.round(value) : value,
            ),
        });
    }

    number(value: number): string {
        return this.#plain.format(value);
    }

    pageRange(pages: PageSpan): string {
        const start = this.number(pages.start);
        return pages.start === pages.end
            ? this.#t('page', { page: start })
            : this.#t('pages', { end: this.number(pages.end), start });
    }

    relativeTime(iso: string, now: number): string {
        const then = Date.parse(iso);
        const elapsed = now - then;
        if (elapsed < JUST_NOW) return this.#t('justNow');
        if (elapsed < MINUTE) {
            return this.#t('secondsAgo', { value: this.#ago(elapsed, SECOND) });
        }
        if (elapsed < HOUR) {
            return this.#t('minutesAgo', { value: this.#ago(elapsed, MINUTE) });
        }
        return elapsed < DAY
            ? this.#t('hoursAgo', { value: this.#ago(elapsed, HOUR) })
            : this.#dates.format(then);
    }
}
