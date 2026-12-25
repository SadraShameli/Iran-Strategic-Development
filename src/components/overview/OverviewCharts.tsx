'use client';

import { useMemo } from 'react';

import type { BookSnapshot } from '~/lib/book/snapshot';

import { ChapterLengths } from '~/components/overview/ChapterLengths';
import { PartsProgress } from '~/components/overview/PartsProgress';
import { chapterLengths } from '~/lib/book/overview/chapterLengths';
import { partProgress } from '~/lib/book/overview/partProgress';

export function OverviewCharts({
    snapshot,
}: Readonly<{ snapshot: BookSnapshot }>) {
    const chapters = useMemo(() => chapterLengths(snapshot), [snapshot]);
    const parts = useMemo(() => partProgress(snapshot), [snapshot]);
    const isWritten = chapters.some(({ words }) => words > 0);
    if (!isWritten && parts.length === 0) return null;
    return (
        <div className="grid gap-4 @4xl/main:auto-cols-fr @4xl/main:grid-flow-col @4xl/main:grid-rows-[auto_1fr]">
            {isWritten ? <ChapterLengths chapters={chapters} /> : null}
            {parts.length === 0 ? null : <PartsProgress parts={parts} />}
        </div>
    );
}
