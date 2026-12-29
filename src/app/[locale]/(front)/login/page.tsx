import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';

import { LoginForm } from '~/components/access/LoginForm';
import { MARKS } from '~/components/front/marks';
import { PublicHeading, PublicLead } from '~/components/front/PublicHeading';
import { PublicPage } from '~/components/front/PublicPage';
import { StoryCanvas } from '~/components/front/StoryCanvas';
import { NEXT_PARAM, safeNextPath } from '~/lib/access/privateRoutes';
import { Access } from '~/server/access/member';
import { currentEntry } from '~/server/access/requireMember';
import { hasRequestedPlan } from '~/server/front/requestedPlan';
import { requestedHumanCheckKey } from '~/server/humanCheck';

export const instant = false;

const CONTENT_ID = 'login';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('access');
    return { robots: { index: false }, title: t('title') };
}

export default async function LoginPage({
    searchParams,
}: PageProps<'/[locale]/login'>) {
    const [entry, query, locale, t, closing] = await Promise.all([
        currentEntry(),
        searchParams,
        getLocale(),
        getTranslations('access'),
        getTranslations('front.closing'),
    ]);
    const next = query[NEXT_PARAM];
    const nextPath = safeNextPath(
        typeof next === 'string' ? next : null,
        locale,
    );
    if (entry.access === Access.Member) redirect(nextPath);
    return (
        <>
            <StoryCanvas isLoginOnly />
            <PublicPage
                aside={
                    <blockquote className="max-w-110 text-lg/loose text-balance text-muted-foreground">
                        {closing.rich('quote', MARKS)}
                    </blockquote>
                }
                asideClassName="hidden content-end lg:grid"
                contentId={CONTENT_ID}
                footerClassName="lg:hidden"
                hasPlan={hasRequestedPlan()}
            >
                <PublicHeading>
                    <span className="text-foreground">{t('title')}</span>
                </PublicHeading>
                <PublicLead>{t('intro')}</PublicLead>
                <LoginForm
                    nextPath={nextPath}
                    siteKey={requestedHumanCheckKey()}
                />
            </PublicPage>
        </>
    );
}
