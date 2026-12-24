'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { LocaleFormat } from '~/lib/i18n/LocaleFormat';

export function useFormat(): LocaleFormat {
    const locale = useLocale();
    const t = useTranslations('common.format');
    return useMemo(() => new LocaleFormat(locale, t), [locale, t]);
}
