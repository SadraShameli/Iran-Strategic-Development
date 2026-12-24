export enum Locale {
    Dutch = 'nl',
    English = 'en',
    Persian = 'fa',
}

export enum TextDirection {
    LeftToRight = 'ltr',
    RightToLeft = 'rtl',
}

export const DEFAULT_LOCALE = Locale.Persian;

export const LOCALES: readonly Locale[] = [
    Locale.Persian,
    Locale.English,
    Locale.Dutch,
];

const KNOWN_LOCALES: ReadonlySet<unknown> = new Set(LOCALES);

const DIRECTIONS: Readonly<Record<Locale, TextDirection>> = {
    [Locale.Dutch]: TextDirection.LeftToRight,
    [Locale.English]: TextDirection.LeftToRight,
    [Locale.Persian]: TextDirection.RightToLeft,
};

const NAMES: Readonly<Record<Locale, string>> = {
    [Locale.Dutch]: 'Nederlands',
    [Locale.English]: 'English',
    [Locale.Persian]: 'فارسی',
};

export function directionOf(locale: Locale): TextDirection {
    return DIRECTIONS[locale];
}

export function isLocale(value: unknown): value is Locale {
    return KNOWN_LOCALES.has(value);
}

export function localeName(locale: Locale): string {
    return NAMES[locale];
}
