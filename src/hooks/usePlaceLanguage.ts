'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { PlaceLanguage } from '~/lib/i18n/placeText';

import { useFormat } from '~/lib/i18n/useFormat';

export function usePlaceLanguage(): PlaceLanguage {
    const locale = useLocale();
    const format = useFormat();
    const t = useTranslations('checks');
    return useMemo(() => ({ format, locale, t }), [format, locale, t]);
}
