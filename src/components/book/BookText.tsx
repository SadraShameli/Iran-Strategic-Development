'use client';

import { cn } from 'cn';
import { useLocale } from 'next-intl';
import type { ComponentProps } from 'react';

import { MarkedText } from '~/components/book/MarkedText';
import { Persian } from '~/components/book/Persian';
import { Locale } from '~/lib/i18n/Locale';
import { textParts } from '~/lib/i18n/textParts';

export function BookText({
    as: Tag = 'span',
    className,
    text,
    ...props
}: Omit<ComponentProps<typeof Persian>, 'children'> &
    Readonly<{ text: string }>) {
    const isPersian =
        useLocale() === Locale.Persian ||
        textParts(text).every((part) => part.isPersian);
    return isPersian ? (
        <Persian as={Tag} className={cn('ltr:text-end', className)} {...props}>
            {text}
        </Persian>
    ) : (
        <Tag className={className} {...props}>
            <MarkedText text={text} />
        </Tag>
    );
}
