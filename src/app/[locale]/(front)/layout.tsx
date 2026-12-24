import '~/styles/front.css';

import type { ReactNode } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

import { StoryProvider } from '~/components/front/StoryProvider';

export default async function FrontLayout({
    children,
}: Readonly<{ children: ReactNode }>) {
    const { access, common, contact, front } = await getMessages();
    return (
        <NextIntlClientProvider messages={{ access, common, contact, front }}>
            <StoryProvider>
                <div className="relative" data-surface="front">
                    {children}
                </div>
            </StoryProvider>
        </NextIntlClientProvider>
    );
}
