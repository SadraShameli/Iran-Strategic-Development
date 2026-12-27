import type { Translations } from '~/lib/book/translations';
import { Locale } from '~/lib/i18n/Locale';

export interface FrontPlan {
    readonly countries: number;
    readonly documents: number;
    readonly looseChapters: readonly LooseChapter[];
    readonly parts: readonly PlanPart[];
}

export interface LocalizedTitle {
    readonly locale: Locale;
    readonly text: string;
}

export interface PlanChapter extends PlanTitle {
    readonly isWritten: boolean;
}

export interface PlanTitle {
    readonly title: string;
    readonly titles?: Translations | undefined;
}

export interface PlanTotals {
    readonly chapters: number;
    readonly loose: number;
    readonly parts: number;
    readonly written: number;
}

export interface ShownChapter {
    readonly isWritten: boolean;
    readonly title: LocalizedTitle;
}

export interface ShownPlan {
    readonly looseChapters: readonly (ShownChapter & {
        readonly partsBefore: number;
    })[];
    readonly parts: readonly {
        readonly chapters: readonly ShownChapter[];
        readonly title: LocalizedTitle;
    }[];
}

interface LooseChapter extends PlanChapter {
    readonly partsBefore: number;
}

interface PlanPart extends PlanTitle {
    readonly chapters: readonly PlanChapter[];
}

export function localizedTitle(
    { title, titles }: PlanTitle,
    locale: Locale,
): LocalizedTitle {
    const translated = titles?.[locale];
    return translated === undefined
        ? { locale: Locale.Persian, text: title }
        : { locale, text: translated };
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

export function shownPlan(
    { looseChapters, parts }: Pick<FrontPlan, 'looseChapters' | 'parts'>,
    locale: Locale,
): ShownPlan {
    const shown = (chapter: PlanChapter): ShownChapter => ({
        isWritten: chapter.isWritten,
        title: localizedTitle(chapter, locale),
    });
    return {
        looseChapters: looseChapters.map((chapter) => ({
            ...shown(chapter),
            partsBefore: chapter.partsBefore,
        })),
        parts: parts.map((part) => ({
            chapters: part.chapters.map(shown),
            title: localizedTitle(part, locale),
        })),
    };
}
