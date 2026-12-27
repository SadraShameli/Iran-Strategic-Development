'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { BookText } from '~/components/book/BookText';
import { BookChecks } from '~/components/overview/BookChecks';
import { BuildDiagnostics } from '~/components/overview/BuildDiagnostics';
import { CHAPTERS_ANCHOR } from '~/components/overview/chapterFilter';
import { ChapterTable } from '~/components/overview/ChapterTable';
import { overviewPlots } from '~/components/overview/LazyPlots';
import { OverviewShapes } from '~/components/overview/OpeningOverview';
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
import { useNow } from '~/hooks/useNow';
import { useSnapshot } from '~/hooks/useSnapshot';
import { hasNoBook } from '~/lib/book/newBook';
import { type BookSnapshot, BuildState } from '~/lib/book/snapshot';

export function OverviewView() {
    const t = useTranslations('overview.chapters');
    const { isBuilding, snapshot, status } = useSnapshot();
    const now = useNow(snapshot === null ? [] : shownTimes(snapshot));

    useEffect(() => {
        void overviewPlots.load();
    }, []);

    if (!snapshot) {
        return status === SnapshotStatus.Loading ? (
            <OverviewShapes />
        ) : (
            <SnapshotEmptyState status={status} />
        );
    }

    if (hasNoBook(snapshot)) return <NoBookYet />;

    const isFailed = snapshot.build.state === BuildState.Failed;

    return (
        <div className="@container/main flex flex-1 flex-col gap-4 page-inset">
            <header className="flex flex-col items-start gap-0.5">
                <div className="flex flex-wrap items-baseline gap-x-2.5">
                    {snapshot.book.title === '' ? null : (
                        <BookText
                            as="h2"
                            className="text-xl font-semibold"
                            text={snapshot.book.title}
                        />
                    )}
                    {snapshot.book.volume ? (
                        <BookText
                            className="text-sm text-muted-foreground"
                            text={snapshot.book.volume}
                        />
                    ) : null}
                </div>
                {snapshot.book.subtitle ? (
                    <BookText
                        as="p"
                        className="text-sm text-muted-foreground"
                        text={snapshot.book.subtitle}
                    />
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

function shownTimes({ builtAt, chapters, notes }: BookSnapshot): string[] {
    const edited = [...chapters, ...notes].map(({ modifiedAt }) => modifiedAt);
    return [builtAt, ...edited].filter(
        (time) => time !== null && time !== undefined,
    );
}
