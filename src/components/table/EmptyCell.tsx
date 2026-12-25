'use client';

import { useTranslations } from 'next-intl';

export function EmptyCell() {
    const t = useTranslations('table');
    return <span className="sr-only">{t('noValue')}</span>;
}
