'use client';

import { useLocale } from 'next-intl';
import { Fragment, type ReactNode } from 'react';

import { Persian } from '~/components/book/Persian';
import { Locale } from '~/lib/i18n/Locale';
import { textParts } from '~/lib/i18n/textParts';

export function MarkedText({ text }: Readonly<{ text: ReactNode }>) {
    const isForeignPage = useLocale() !== Locale.Persian;
    const parts =
        isForeignPage && typeof text === 'string' ? textParts(text) : [];
    if (!parts.some(({ isPersian }) => isPersian)) return text;
    return (
        <span>
            {parts.map((part, index) =>
                part.isPersian ? (
                    <Persian key={`${String(index)}-persian`}>
                        {part.text}
                    </Persian>
                ) : (
                    <Fragment key={`${String(index)}-text`}>
                        {part.text}
                    </Fragment>
                ),
            )}
        </span>
    );
}
