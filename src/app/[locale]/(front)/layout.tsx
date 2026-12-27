import '~/styles/front.css';

import type { ReactNode } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

import { StoryProvider } from '~/components/front/StoryProvider';
import { PageSurface, Surface } from '~/components/surface/PageSurface';

export default async function FrontLayout({
    children,
}: Readonly<{ children: ReactNode }>) {
    const { access, common, contact, front } = await getMessages();
    return (
        <NextIntlClientProvider messages={{ access, common, contact, front }}>
            <PageSurface surface={Surface.Front} />
            <StoryProvider>
                <div className="relative">{children}</div>
            </StoryProvider>
        </NextIntlClientProvider>
    );
}
