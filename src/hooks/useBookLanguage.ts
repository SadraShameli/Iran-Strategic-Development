'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { BookLanguage } from '~/lib/i18n/shownBook';
import { useFormat } from '~/lib/i18n/useFormat';

export function useBookLanguage(): BookLanguage {
    const locale = useLocale();
    const format = useFormat();
    const t = useTranslations('common.entry');
    return useMemo(() => ({ format, locale, t }), [format, locale, t]);
}
