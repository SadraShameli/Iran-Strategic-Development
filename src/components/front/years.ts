import { Locale } from '~/lib/i18n/Locale';

const FIRST_YEARS: Readonly<Record<Locale, number>> = {
    [Locale.Dutch]: 2026,
    [Locale.English]: 2026,
    [Locale.Persian]: 1405,
};

export const HORIZON_OFFSETS = [10, 25, 45] as const;

export function firstYearIn(locale: Locale): number {
    return FIRST_YEARS[locale];
}

export function horizonYears(
    locale: Locale,
): readonly [first: number, second: number, third: number] {
    const [first, second, third] = HORIZON_OFFSETS;
    const start = firstYearIn(locale);
    return [start + first, start + second, start + third];
}
