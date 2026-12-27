'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { Persian } from '~/components/book/Persian';
import { BookChecks } from '~/components/overview/BookChecks';
import { BuildDiagnostics } from '~/components/overview/BuildDiagnostics';
import { CHAPTERS_ANCHOR } from '~/components/overview/chapterFilter';
import { ChapterTable } from '~/components/overview/ChapterTable';
import { loadPlots } from '~/components/overview/LazyPlots';
import { OverviewCharts } from '~/components/overview/OverviewCharts';
import { SectionCards } from '~/components/overview/SectionCards';
import { NoBookYet } from '~/components/snapshot/NoBookYet';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import { EVERY_FEW_SECONDS, useNow } from '~/hooks/useNow';
import { useSnapshot } from '~/hooks/useSnapshot';
import { hasNoBook } from '~/lib/book/newBook';
import { BuildState } from '~/lib/book/snapshot';

const CARD_PLACEHOLDERS = ['pages', 'words', 'chapters', 'build'];

export function OverviewView() {
    const t = useTranslations('overview.chapters');
    const { isBuilding, snapshot, status } = useSnapshot();
    const now = useNow(EVERY_FEW_SECONDS);

    useEffect(() => {
        void loadPlots();
    }, []);

    if (!snapshot) {
        return status === SnapshotStatus.Loading ? (
            <OverviewSkeleton />
        ) : (
            <SnapshotEmptyState status={status} />
        );
    }

    if (hasNoBook(snapshot)) return <NoBookYet />;

    const isFailed = snapshot.build.state === BuildState.Failed;

    return (
        <div className="@container/main flex flex-1 flex-col gap-4 page-inset">
            <header className="flex flex-col items-start gap-0.5">
                <Persian
                    as="div"
                    className="flex flex-wrap items-baseline gap-x-2.5 ltr:justify-end ltr:text-end"
                >
                    {snapshot.book.title === '' ? null : (
                        <Persian as="h2" className="text-xl font-semibold">
                            {snapshot.book.title}
                        </Persian>
                    )}
                    {snapshot.book.volume ? (
                        <span className="text-sm text-muted-foreground">
                            {snapshot.book.volume}
                        </span>
                    ) : null}
                </Persian>
                {snapshot.book.subtitle ? (
                    <Persian
                        as="p"
                        className="text-sm text-muted-foreground ltr:text-end"
                    >
                        {snapshot.book.subtitle}
                    </Persian>
                ) : null}
            </header>
            <SectionCards
                isBuilding={isBuilding}
                now={now}
                snapshot={snapshot}
            />
            {isFailed ? (
                <BuildDiagnostics
                    book={snapshot}
                    build={snapshot.build}
                    hasVersion={snapshot.version !== null}
                />
            ) : null}
            <OverviewCharts snapshot={snapshot} />
            <Card
                className="scroll-mt-20 gap-0 overflow-clip pb-0"
                id={CHAPTERS_ANCHOR}
            >
                <CardHeader>
                    <CardTitle>{t('title')}</CardTitle>
                    <CardDescription>{t('description')}</CardDescription>
                </CardHeader>
                <CardContent className="px-0">
                    <ChapterTable now={now} snapshot={snapshot} />
                </CardContent>
            </Card>
            <BookChecks book={snapshot} checks={snapshot.checks ?? []} />
        </div>
    );
}

function OverviewSkeleton() {
    return (
        <div
            aria-busy
            className="@container/main flex flex-1 flex-col gap-4 page-inset"
        >
            <Skeleton className="h-12.5 w-80 max-w-full" />
            <div className="grid grid-cols-2 gap-3 @3xl/main:grid-cols-4">
                {CARD_PLACEHOLDERS.map((key) => (
                    <Skeleton className="h-25 rounded-xl" key={key} />
                ))}
            </div>
            <div className="grid gap-4 @4xl/main:grid-cols-2">
                <Skeleton className="h-107 rounded-xl @4xl/main:h-128" />
                <Skeleton className="h-128 rounded-xl" />
            </div>
            <Skeleton className="h-96 rounded-xl" />
        </div>
    );
}
