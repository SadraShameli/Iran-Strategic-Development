import '~/styles/globals.css';

import type { Metadata } from 'next';

import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import { notFound } from 'next/navigation';

import { geist, vazirmatn } from '~/app/fonts';
import { DirectionProvider } from '~/components/ui/direction';
import { Toaster } from '~/components/ui/sonner';
import { TooltipProvider } from '~/components/ui/tooltip';
import { directionOf, isLocale, type Locale, LOCALES } from '~/lib/i18n/Locale';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('common.site');
    return {
        description: t('description'),
        icons: [
            { rel: 'icon', sizes: '32x32', url: '/favicon.ico' },
            { rel: 'icon', type: 'image/svg+xml', url: '/icon.svg' },
            { rel: 'apple-touch-icon', url: '/apple-touch-icon.png' },
        ],
        title: { default: t('name'), template: `%s · ${t('name')}` },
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
    const [locale, { common }, t] = await Promise.all([
        getLocale(),
        getMessages(),
        getTranslations('common'),
    ]);
    const direction = directionOf(locale);
    return (
        <html
            className={`${geist.variable} ${vazirmatn.variable}`}
            dir={direction}
            lang={locale}
            suppressHydrationWarning
        >
            <body className="font-sans antialiased">
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    disableTransitionOnChange
                    enableSystem
                >
                    <DirectionProvider dir={direction}>
                        <TooltipProvider delayDuration={200}>
                            <NextIntlClientProvider messages={{ common }}>
                                {children}
                            </NextIntlClientProvider>
                        </TooltipProvider>
                        <Toaster
                            containerAriaLabel={t('notifications')}
                            dir={direction}
                        />
                    </DirectionProvider>
                </ThemeProvider>
            </body>
        </html>
    );
}
