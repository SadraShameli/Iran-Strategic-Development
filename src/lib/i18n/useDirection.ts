'use client';

import { useLocale } from 'next-intl';

import { directionOf, type TextDirection } from '~/lib/i18n/Locale';

export function useDirection(): TextDirection {
    return directionOf(useLocale());
}
