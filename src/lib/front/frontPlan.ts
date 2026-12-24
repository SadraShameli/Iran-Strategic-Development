import { Locale } from '~/lib/i18n/Locale';
import { ENGLISH_BOOK_TITLES } from '~/lib/i18n/messages/en/bookTitles';

export interface FrontPlan {
    readonly countries: number;
    readonly documents: number;
    readonly looseChapters: readonly PlanChapter[];
    readonly parts: readonly PlanPart[];
}

export interface LocalizedTitle {
    readonly locale: Locale;
    readonly text: string;
}

export interface PlanChapter {
    readonly isWritten: boolean;
    readonly title: string;
}

export interface PlanTotals {
    readonly chapters: number;
    readonly loose: number;
    readonly parts: number;
    readonly written: number;
}

export interface ShownPart {
    readonly chapters: readonly {
        readonly isWritten: boolean;
        readonly title: LocalizedTitle;
    }[];
    readonly title: LocalizedTitle;
}

interface PlanPart {
    readonly chapters: readonly PlanChapter[];
    readonly title: string;
}

export function localizedTitle(title: string, locale: Locale): LocalizedTitle {
    const english = ENGLISH_BOOK_TITLES[title];
    return english !== undefined && locale === Locale.English
        ? { locale: Locale.English, text: english }
        : { locale: Locale.Persian, text: title };
}

export function planTotals({ looseChapters, parts }: FrontPlan): PlanTotals {
    const chapters = [
        ...looseChapters,
        ...parts.flatMap((part) => part.chapters),
    ];
    return {
        chapters: chapters.length,
        loose: looseChapters.length,
        parts: parts.length,
        written: chapters.filter((chapter) => chapter.isWritten).length,
    };
}

export function shownParts(
    parts: FrontPlan['parts'],
    locale: Locale,
): ShownPart[] {
    return parts.map(({ chapters, title }) => ({
        chapters: chapters.map((chapter) => ({
            isWritten: chapter.isWritten,
            title: localizedTitle(chapter.title, locale),
        })),
        title: localizedTitle(title, locale),
    }));
}
