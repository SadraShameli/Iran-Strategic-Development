'use client';

import '~/styles/front.css';

import { useTranslations } from 'next-intl';

import { Membership } from '~/components/access/MembershipCheck';
import { useMembership } from '~/components/access/useMembership';
import { LogoDrawing } from '~/components/brand/Logo';
import { ErrorNumber } from '~/components/failure/ErrorNumber';
import { RetryButton } from '~/components/failure/RetryButton';
import { PublicHeading, PublicLead } from '~/components/front/PublicHeading';
import { PublicPage } from '~/components/front/PublicPage';
import { PageSurface } from '~/components/surface/PageSurface';
import { Surface } from '~/components/surface/Surface';
import { Button } from '~/components/ui/button';
import { HOME_PATH } from '~/lib/access/privateRoutes';
import { Link } from '~/lib/i18n/navigation';

const CONTENT_ID = 'problem-text';

export function PublicProblem({
    hint,
    isRetrying = false,
    number = null,
    onRetry,
    title,
}: Readonly<{
    hint: string;
    isRetrying?: boolean;
    number?: null | string;
    onRetry?: () => void;
    title: string;
}>) {
    const t = useTranslations('common.problem');
    const account = useTranslations('access.menu');
    const isMember = useMembership(true) === Membership.Member;
    return (
        <>
            <PageSurface surface={Surface.Front} />
            <PublicPage
                aside={
                    <LogoDrawing className="mx-auto my-10 w-full max-w-96" />
                }
                asideClassName="hidden lg:block"
                contentId={CONTENT_ID}
            >
                <PublicHeading>
                    <span className="text-foreground">{title}</span>
                </PublicHeading>
                <PublicLead>
                    <span role="status">{hint}</span>
                </PublicLead>
                {number === null ? null : <ErrorNumber number={number} />}
                <div className="mt-9 flex flex-wrap gap-3">
                    {onRetry ? (
                        <RetryButton
                            isRetrying={isRetrying}
                            onClick={onRetry}
                            size="pill"
                        >
                            {t('retry')}
                        </RetryButton>
                    ) : null}
                    <Button
                        asChild
                        size="pill"
                        variant={onRetry ? 'outline' : 'default'}
                    >
                        <Link href="/">{t('home')}</Link>
                    </Button>
                    {isMember ? (
                        <Button asChild size="pill" variant="outline">
                            <Link href={HOME_PATH}>{account('workspace')}</Link>
                        </Button>
                    ) : null}
                </div>
            </PublicPage>
        </>
    );
}
