'use client';

import type { ReactNode } from 'react';

import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl';
import { useMemo } from 'react';

import type { Messages } from '~/lib/i18n/messages';

export function AddedTexts({
    children,
    messages,
}: Readonly<{ children: ReactNode; messages: Partial<Messages> }>) {
    const locale = useLocale();
    const frame = useMessages();
    const all = useMemo(() => ({ ...frame, ...messages }), [frame, messages]);
    return (
        <NextIntlClientProvider locale={locale} messages={all}>
            {children}
        </NextIntlClientProvider>
    );
}
