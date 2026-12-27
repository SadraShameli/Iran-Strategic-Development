'use client';

import '~/styles/globals.css';

import { ThemeProvider } from 'next-themes';
import { usePathname } from 'next/navigation';

import { geist } from '~/app/fonts';
import { Logo } from '~/components/brand/Logo';
import { RetryButton } from '~/components/failure/RetryButton';
import { Button } from '~/components/ui/button';
import { type PageError, useErrorNumber } from '~/hooks/useErrorNumber';
import { useRetry } from '~/hooks/useRetry';
import { directionOf, Locale } from '~/lib/i18n/Locale';
import { localizedPath, splitLocale } from '~/lib/i18n/localePath';
import { problemMessages } from '~/lib/i18n/messages/en/problem';
import { persianProblemMessages } from '~/lib/i18n/messages/fa/problem';
import { dutchProblemMessages } from '~/lib/i18n/messages/nl/problem';

const TEXTS = {
    [Locale.Dutch]: dutchProblemMessages,
    [Locale.English]: problemMessages,
    [Locale.Persian]: persianProblemMessages,
};

export default function BrokenSite({
    error,
    retry,
}: Readonly<{ error: PageError; retry: () => void }>) {
    const number = useErrorNumber(error);
    const { isRetrying, isWaiting, tryAgain } = useRetry(retry);
    const { locale } = splitLocale(usePathname());
    const texts = TEXTS[locale];
    return (
        <html
            className={geist.variable}
            dir={directionOf(locale)}
            lang={locale}
            suppressHydrationWarning
        >
            <body className="font-sans antialiased">
                <title>{texts.errorTitle}</title>
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    enableSystem
                >
                    <main className="grid min-h-svh content-center justify-items-center gap-4 p-6 text-center">
                        <Logo className="size-16" />
                        <h1 className="text-3xl/snug font-medium text-balance lg:text-5xl/snug">
                            {texts.errorTitle}
                        </h1>
                        <p
                            className="text-lg/loose text-balance text-muted-foreground"
                            role="status"
                        >
                            {isWaiting ? texts.offline : texts.errorHint}
                        </p>
                        {number === null ? null : (
                            <p className="text-sm text-muted-foreground">
                                {texts.errorNumber.replace('{number}', number)}
                            </p>
                        )}
                        <div className="mt-5 flex flex-wrap justify-center gap-3">
                            <RetryButton
                                isRetrying={isRetrying}
                                onClick={tryAgain}
                                size="pill"
                            >
                                {texts.retry}
                            </RetryButton>
                            <Button asChild size="pill" variant="outline">
                                <a href={localizedPath('/', locale)}>
                                    {texts.home}
                                </a>
                            </Button>
                        </div>
                    </main>
                </ThemeProvider>
            </body>
        </html>
    );
}
