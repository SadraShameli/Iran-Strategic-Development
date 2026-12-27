'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { PlaceLanguage } from '~/lib/i18n/placeText';
import { useFormat } from '~/lib/i18n/useFormat';

export function usePlaceLanguage(): PlaceLanguage {
    const format = useFormat();
    const t = useTranslations('checks');
    return useMemo(() => ({ format, t }), [format, t]);
}
