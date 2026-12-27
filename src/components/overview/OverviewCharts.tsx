'use client';

import { useMemo } from 'react';

import type { BookSnapshot } from '~/lib/book/snapshot';

import { FailedLoad } from '~/components/failure/FailedLoad';
import { ChapterLengths } from '~/components/overview/ChapterLengths';
import { overviewPlots } from '~/components/overview/LazyPlots';
import { PartsProgress } from '~/components/overview/PartsProgress';
import { retryPart } from '~/hooks/retryPart';
import { useLazyPart } from '~/hooks/useLazyPart';
import { chapterLengths } from '~/lib/book/overview/chapterLengths';
import { partProgress } from '~/lib/book/overview/partProgress';
import { PartState } from '~/lib/request/LazyPart';

export function OverviewCharts({
    snapshot,
}: Readonly<{ snapshot: BookSnapshot }>) {
    const chapters = useMemo(() => chapterLengths(snapshot), [snapshot]);
    const parts = useMemo(() => partProgress(snapshot), [snapshot]);
    const plots = useLazyPart(overviewPlots);
    const isWritten = chapters.some(({ words }) => words > 0);
    if (!isWritten && parts.length === 0) return null;
    if (plots.state === PartState.Failed) {
        return (
            <FailedLoad
                failure={null}
                onRetry={() => {
                    void retryPart(overviewPlots);
                }}
            />
        );
    }
    return (
        <div className="grid gap-4 @4xl/main:auto-cols-fr @4xl/main:grid-flow-col @4xl/main:grid-rows-[auto_1fr]">
            {isWritten ? <ChapterLengths chapters={chapters} /> : null}
            {parts.length === 0 ? null : <PartsProgress parts={parts} />}
        </div>
    );
}
