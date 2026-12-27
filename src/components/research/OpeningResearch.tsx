'use client';

import { useTranslations } from 'next-intl';

import { OpeningShape } from '~/components/moving/LongWait';
import { Skeleton } from '~/components/ui/skeleton';

const SKELETON_ROWS = 12;

export function LoadingDocuments() {
    const t = useTranslations('research.archive');
    return (
        <OpeningShape
            className="@container min-h-0 flex-1 overflow-hidden"
            said={t('loading')}
        >
            <div className="flex gap-2 px-(--card-spacing) py-3">
                <Skeleton className="h-8 w-full @2xl:w-64" />
                <Skeleton className="hidden h-8 w-40 @2xl:block" />
            </div>
            {Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <div
                    className="flex h-16 items-center gap-6 border-t px-(--card-spacing) @2xl:h-10"
                    key={row}
                >
                    <Skeleton className="h-4 w-2/3 @2xl:w-1/3" />
                    <Skeleton className="ms-auto hidden h-4 w-32 @2xl:block" />
                    <Skeleton className="hidden h-4 w-12 @2xl:block" />
                </div>
            ))}
        </OpeningShape>
    );
}

export function OpeningResearch() {
    return (
        <div className="flex h-[calc(100svh-var(--header-height))] appear-late flex-col overflow-hidden bg-background [--bars-above:0px] [--card-spacing:--spacing(4)] md:h-[calc(100svh-var(--header-height)-1rem)] md:rounded-b-xl lg:[--card-spacing:--spacing(6)]">
            <div className="shrink-0 px-(--card-spacing) pt-4 lg:pt-6">
                <Skeleton className="h-8 w-full sm:w-64" />
            </div>
            <LoadingDocuments />
        </div>
    );
}
