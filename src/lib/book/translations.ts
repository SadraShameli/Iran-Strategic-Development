import { Locale } from '~/lib/i18n/Locale';

export type TranslatedLocale = Exclude<Locale, Locale.Persian>;

export type Translations = Readonly<
    Partial<Record<Locale, string | undefined>>
>;

export interface Named extends Labelled, Titled {}

interface Labelled {
    readonly label: string;
    readonly labels?: Translations | undefined;
}

interface Titled {
    readonly title: string;
    readonly titles?: Translations | undefined;
}

export const TRANSLATED_LOCALES: readonly TranslatedLocale[] = [
    Locale.English,
    Locale.Dutch,
];

export function givenTranslations(
    translations: Translations = {},
): Translations | undefined {
    const given = TRANSLATED_LOCALES.flatMap((locale) => {
        const text = translations[locale]?.trim() ?? '';
        return text === '' ? [] : [[locale, text] as const];
    });
    return given.length === 0 ? undefined : Object.fromEntries(given);
}

export function isSameTranslations(
    first: Translations | undefined,
    second: Translations | undefined,
): boolean {
    return TRANSLATED_LOCALES.every(
        (locale) => (first?.[locale] ?? '') === (second?.[locale] ?? ''),
    );
}

export function ownLabel({ label, labels }: Labelled): string {
    return labels?.[Locale.Persian] ?? label;
}

export function ownTitle({ title, titles }: Titled): string {
    return titles?.[Locale.Persian] ?? title;
}
