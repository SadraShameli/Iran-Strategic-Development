'use client';

import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ErrorNumber } from '~/components/failure/ErrorNumber';
import { RetryButton } from '~/components/failure/RetryButton';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import { HOME_PATH } from '~/lib/access/privateRoutes';
import { Link, usePathname } from '~/lib/i18n/navigation';

export function WorkspaceProblem({
    hint,
    icon: Icon,
    isRetrying = false,
    number = null,
    onRetry,
    title,
}: Readonly<{
    hint: string;
    icon: LucideIcon;
    isRetrying?: boolean;
    number?: null | string;
    onRetry?: () => void;
    title: string;
}>) {
    const t = useTranslations('common.problem');
    const isOverview = usePathname() === HOME_PATH;
    return (
        <Empty>
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <Icon />
                </EmptyMedia>
                <EmptyTitle>
                    <h2>{title}</h2>
                </EmptyTitle>
                <EmptyDescription role="status">{hint}</EmptyDescription>
                {number === null ? null : <ErrorNumber number={number} />}
            </EmptyHeader>
            <EmptyContent className="flex-row flex-wrap justify-center gap-2">
                {onRetry ? (
                    <RetryButton isRetrying={isRetrying} onClick={onRetry}>
                        {t('retry')}
                    </RetryButton>
                ) : null}
                <Button asChild variant={onRetry ? 'outline' : 'default'}>
                    <Link href={isOverview ? '/' : HOME_PATH}>
                        {t(isOverview ? 'home' : 'overview')}
                    </Link>
                </Button>
            </EmptyContent>
        </Empty>
    );
}
