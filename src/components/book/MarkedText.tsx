'use client';

import { useLocale } from 'next-intl';
import { Fragment, type ReactNode } from 'react';

import { Persian } from '~/components/book/Persian';
import { Locale } from '~/lib/i18n/Locale';
import { textParts } from '~/lib/i18n/textParts';

export function MarkedText({ text }: Readonly<{ text: ReactNode }>) {
    const locale = useLocale();
    if (typeof text !== 'string' || locale === Locale.Persian) return text;
    return textParts(text).map((part, index) =>
        part.isPersian ? (
            <Persian key={`${String(index)}-persian`}>{part.text}</Persian>
        ) : (
            <Fragment key={`${String(index)}-text`}>{part.text}</Fragment>
        ),
    );
}
