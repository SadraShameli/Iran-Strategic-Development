import '~/styles/globals.css';

import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import { notFound } from 'next/navigation';
import { preload } from 'react-dom';

import { geist } from '~/app/fonts';
import {
    EarlyPresses,
    EarlyPressesAnswer,
} from '~/components/early/EarlyPresses';
import { KeptPage } from '~/components/i18n/KeptPage';
import { MovingProvider } from '~/components/moving/MovingProvider';
import { ThemeColor } from '~/components/ThemeColor';
import { DirectionProvider } from '~/components/ui/direction';
import { Toaster } from '~/components/ui/sonner';
import { TooltipProvider } from '~/components/ui/tooltip';
import { directionOf, isLocale, type Locale, LOCALES } from '~/lib/i18n/Locale';
import { pickTexts, SITE_TEXTS } from '~/lib/i18n/textGroups';
import { firstFonts } from '~/lib/site/firstFonts';
import { shareCard } from '~/lib/site/shareCard';
import { siteOrigin } from '~/server/front/siteOrigin';

export async function generateMetadata(): Promise<Metadata> {
    const [t, locale] = await Promise.all([
        getTranslations('common.site'),
        getLocale(),
    ]);
    return {
        ...shareCard(locale, t),
        description: t('description'),
        icons: [
            { rel: 'icon', sizes: '32x32', url: '/favicon.ico' },
            { rel: 'icon', type: 'image/svg+xml', url: '/icon.svg' },
            { rel: 'apple-touch-icon', url: '/apple-touch-icon.png' },
        ],
        metadataBase: siteOrigin(),
        title: {
            default: `${t('reform')} · ${t('name')}`,
            template: `%s · ${t('name')}`,
        },
    };
}

export function generateStaticParams(): { locale: Locale }[] {
    return LOCALES.map((locale) => ({ locale }));
}

export default async function RootLayout({
    children,
    params,
}: LayoutProps<'/[locale]'>) {
    const { locale: segment } = await params;
    if (!isLocale(segment)) notFound();
    const [locale, messages, t] = await Promise.all([
        getLocale(),
        getMessages(),
        getTranslations('common'),
    ]);
    const direction = directionOf(locale);
    for (const font of firstFonts(locale)) {
        preload(font, {
            as: 'font',
            crossOrigin: 'anonymous',
            type: 'font/woff2',
        });
    }
    return (
        <html
            className={geist.variable}
            data-scroll-behavior="smooth"
            dir={direction}
            lang={locale}
            suppressHydrationWarning
        >
            <body className="font-sans antialiased">
                <EarlyPresses />
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    disableTransitionOnChange
                    enableSystem
                >
                    <ThemeColor />
                    <KeptPage />
                    <DirectionProvider dir={direction}>
                        <TooltipProvider delayDuration={200}>
                            <NextIntlClientProvider
                                messages={pickTexts(messages, SITE_TEXTS)}
                            >
                                <MovingProvider>{children}</MovingProvider>
                                <Toaster
                                    closeLabel={t('close')}
                                    containerAriaLabel={t('notifications')}
                                    dir={direction}
                                />
                            </NextIntlClientProvider>
                        </TooltipProvider>
                        <EarlyPressesAnswer />
                    </DirectionProvider>
                </ThemeProvider>
            </body>
        </html>
    );
}
