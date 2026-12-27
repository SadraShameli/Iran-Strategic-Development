'use client';

import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ErrorNumber } from '~/components/failure/ErrorNumber';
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
    number = null,
    onRetry,
    title,
}: Readonly<{
    hint: string;
    icon: LucideIcon;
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
                    <Button onClick={onRetry}>{t('retry')}</Button>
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
