import { Locale } from '~/lib/i18n/Locale';
import { ENGLISH_BOOK_TITLES } from '~/lib/i18n/messages/en/bookTitles';
import { DUTCH_BOOK_TITLES } from '~/lib/i18n/messages/nl/bookTitles';

type TitleTranslations = ReadonlyMap<string, string>;

const BOOK_TITLES: Readonly<Partial<Record<Locale, TitleTranslations>>> = {
    [Locale.Dutch]: new Map(Object.entries(DUTCH_BOOK_TITLES)),
    [Locale.English]: new Map(Object.entries(ENGLISH_BOOK_TITLES)),
};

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

interface PlanPart {
    readonly chapters: readonly PlanChapter[];
    readonly title: string;
}

export function localizedTitle(title: string, locale: Locale): LocalizedTitle {
    const translated = BOOK_TITLES[locale]?.get(title);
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
    const shown = ({ isWritten, title }: PlanChapter): ShownChapter => ({
        isWritten,
        title: localizedTitle(title, locale),
    });
    return {
        looseChapters: looseChapters.map((chapter) => ({
            ...shown(chapter),
            partsBefore: chapter.partsBefore,
        })),
        parts: parts.map(({ chapters, title }) => ({
            chapters: chapters.map(shown),
            title: localizedTitle(title, locale),
        })),
    };
}
