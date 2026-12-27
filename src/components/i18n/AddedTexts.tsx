'use client';

import type { ReactNode } from 'react';

import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl';
import { useMemo } from 'react';

import type { SomeTexts } from '~/lib/i18n/textGroups';

export function AddedTexts({
    children,
    messages,
}: Readonly<{ children: ReactNode; messages: SomeTexts }>) {
    const locale = useLocale();
    const frame = useMessages();
    const all = useMemo(() => ({ ...frame, ...messages }), [frame, messages]);
    return (
        <NextIntlClientProvider locale={locale} messages={all}>
            {children}
        </NextIntlClientProvider>
    );
}
