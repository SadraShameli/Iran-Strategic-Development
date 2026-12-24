import type { ReactNode } from 'react';

import { NextIntlClientProvider } from 'next-intl';

import { DirectionProvider } from '~/components/ui/direction';
import { directionOf, Locale } from '~/lib/i18n/Locale';
import { messagesIn } from '~/lib/i18n/messages';

export function withMessages(
    children: ReactNode,
    locale: Locale = Locale.English,
): ReactNode {
    return (
        <NextIntlClientProvider
            locale={locale}
            messages={messagesIn(locale)}
            onError={(error) => {
                throw error;
            }}
            timeZone="UTC"
        >
            <DirectionProvider dir={directionOf(locale)}>
                {children}
            </DirectionProvider>
        </NextIntlClientProvider>
    );
}
