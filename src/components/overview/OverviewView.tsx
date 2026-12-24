'use client';

import { useTranslations } from 'next-intl';

import { Persian } from '~/components/book/Persian';
import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { BookChecks } from '~/components/overview/BookChecks';
import { BuildDiagnostics } from '~/components/overview/BuildDiagnostics';
import { CHAPTERS_ANCHOR } from '~/components/overview/chapterFilter';
import { ChapterTable } from '~/components/overview/ChapterTable';
import { OverviewCharts } from '~/components/overview/OverviewCharts';
import { SectionCards } from '~/components/overview/SectionCards';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import { useNow } from '~/hooks/useNow';
import { useSnapshot } from '~/hooks/useSnapshot';
import { BuildState } from '~/lib/book/snapshot';

const CLOCK_TICK_MS = 5000;
const CARD_PLACEHOLDERS = ['pages', 'words', 'chapters', 'build'];

export function OverviewView() {
    const t = useTranslations('overview.chapters');
    const { snapshot, status } = useSnapshot();
    const now = useNow(CLOCK_TICK_MS);

    if (!snapshot) {
        return status === SnapshotStatus.Loading ? (
            <OverviewSkeleton />
        ) : (
            <SnapshotEmptyState status={status} />
        );
    }

    const isFailed = snapshot.build.state === BuildState.Failed;

    return (
        <div className="@container/main flex flex-1 flex-col gap-4 p-4 lg:px-6">
            <header className="flex flex-col items-start gap-0.5">
                <Persian
                    as="div"
                    className="flex flex-wrap items-baseline gap-x-2.5"
                >
                    <Persian as="h2" className="text-xl font-semibold">
                        {snapshot.book.title}
                    </Persian>
                    {snapshot.book.volume ? (
                        <span className="text-sm text-muted-foreground">
                            {snapshot.book.volume}
                        </span>
                    ) : null}
                </Persian>
                {snapshot.book.subtitle ? (
                    <Persian as="p" className="text-sm text-muted-foreground">
                        {snapshot.book.subtitle}
                    </Persian>
                ) : null}
            </header>
            <SectionCards now={now} snapshot={snapshot} />
            {isFailed ? <BuildDiagnostics build={snapshot.build} /> : null}
            <OverviewCharts snapshot={snapshot} />
            <Card
                className="scroll-mt-20 gap-3 overflow-hidden pb-0"
                id={CHAPTERS_ANCHOR}
                size="sm"
            >
                <CardHeader>
                    <CardTitle>{t('title')}</CardTitle>
                    <CardDescription>{t('description')}</CardDescription>
                    <CardAction>
                        <AddEntryButton />
                    </CardAction>
                </CardHeader>
                <CardContent className="px-0">
                    <ChapterTable now={now} snapshot={snapshot} />
                </CardContent>
            </Card>
            <BookChecks checks={snapshot.checks ?? []} />
        </div>
    );
}

function OverviewSkeleton() {
    return (
        <div aria-busy className="flex flex-col gap-4 p-4 lg:px-6">
            <Skeleton className="h-13 w-80 max-w-full" />
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {CARD_PLACEHOLDERS.map((key) => (
                    <Skeleton className="h-18 rounded-xl" key={key} />
                ))}
            </div>
            <Skeleton className="h-80 rounded-xl" />
            <Skeleton className="h-96 rounded-xl" />
        </div>
    );
}
