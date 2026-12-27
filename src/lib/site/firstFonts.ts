import { Locale } from '~/lib/i18n/Locale';

const PERSIAN_FONTS = '/fonts/vazirmatn-33.003';

export function firstFonts(locale: Locale): readonly string[] {
    return locale === Locale.Persian
        ? [`${PERSIAN_FONTS}/Regular.woff2`, `${PERSIAN_FONTS}/Medium.woff2`]
        : [];
}
