import type { Metadata } from 'next';

import type { Translator } from '~/lib/i18n/Translator';

import { Locale, LOCALES } from '~/lib/i18n/Locale';

const TERRITORIES: Readonly<Record<Locale, string>> = {
    [Locale.Dutch]: 'nl_NL',
    [Locale.English]: 'en_GB',
    [Locale.Persian]: 'fa_IR',
};

export const SHARE_PICTURE = { height: 630, width: 1200 };

export function shareCard(
    locale: Locale,
    t: Translator<'common.site'>,
): Pick<Metadata, 'openGraph' | 'twitter'> {
    return {
        openGraph: {
            alternateLocale: LOCALES.filter((other) => other !== locale).map(
                (other) => TERRITORIES[other],
            ),
            images: [
                {
                    ...SHARE_PICTURE,
                    alt: t('share'),
                    type: 'image/png',
                    url: sharePicture(locale),
                },
            ],
            locale: TERRITORIES[locale],
            siteName: t('name'),
            type: 'website',
        },
        twitter: { card: 'summary_large_image' },
    };
}

export function sharePicture(locale: Locale): string {
    return `/share/${locale}.png`;
}
