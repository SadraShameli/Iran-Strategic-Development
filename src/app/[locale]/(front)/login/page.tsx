import type { Metadata } from 'next';

import { getLocale, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { LoginForm } from '~/components/access/LoginForm';
import { Wordmark } from '~/components/brand/Wordmark';
import { ThemeToggle } from '~/components/dashboard/ThemeToggle';
import { MARKS } from '~/components/front/marks';
import { StoryCanvas } from '~/components/front/StoryCanvas';
import { LanguageMenu } from '~/components/i18n/LanguageMenu';
import {
    HOME_PATH,
    NEXT_PARAM,
    safeNextPath,
} from '~/lib/access/privateRoutes';
import { localizedPath } from '~/lib/i18n/localePath';
import { Access, entryFor } from '~/server/access/member';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('access');
    return { robots: { index: false }, title: t('title') };
}

export default async function LoginPage({
    searchParams,
}: PageProps<'/[locale]/login'>) {
    const [query, locale, closing, requestHeaders] = await Promise.all([
        searchParams,
        getLocale(),
        getTranslations('front.closing'),
        headers(),
    ]);
    const next = query[NEXT_PARAM];
    const nextPath = safeNextPath(
        typeof next === 'string' ? next : null,
        localizedPath(HOME_PATH, locale),
    );
    const entry = await entryFor(requestHeaders);
    if (entry.access === Access.Member) redirect(nextPath);
    return (
        <>
            <StoryCanvas isLoginOnly />
            <main className="relative z-1 grid min-h-svh lg:grid-cols-2">
                <div className="front-gutter relative grid place-items-center bg-background py-20">
                    <div className="absolute inset-s-4 top-4 flex">
                        <LanguageMenu />
                        <ThemeToggle />
                    </div>
                    <LoginForm nextPath={nextPath} />
                </div>
                <div className="hidden flex-col justify-between border-s p-9 lg:flex">
                    <Wordmark />
                    <blockquote className="max-w-110 text-lg/loose text-muted-foreground">
                        {closing.rich('quote', MARKS)}
                    </blockquote>
                </div>
            </main>
        </>
    );
}
