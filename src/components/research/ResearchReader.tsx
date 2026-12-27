'use client';

import { FileQuestionIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Profiler, type ProfilerOnRenderCallback, useMemo } from 'react';

import type { ReaderTarget } from '~/components/research/ResearchDocumentView';
import type { Neighbours } from '~/lib/book/research/researchBrowse';
import type { ResearchIndexEntry } from '~/lib/book/research/researchIndex';

import { FailedLoad } from '~/components/failure/FailedLoad';
import { documentView } from '~/components/research/documentView';
import {
    BackButton,
    type BackLink,
    ReaderBar,
} from '~/components/research/ReaderBar';
import { RESEARCH_KIND_LABELS } from '~/components/research/researchKindLabels';
import {
    ResearchFailure,
    ResearchMessage,
} from '~/components/research/ResearchMessage';
import { Skeleton, SkeletonText } from '~/components/ui/skeleton';
import { retryPart } from '~/hooks/retryPart';
import { useLazyPart } from '~/hooks/useLazyPart';
import { LoadState } from '~/hooks/useLoaded';
import { useResearchDocument } from '~/hooks/useResearchDocument';
import {
    type MatchMode,
    PersianPattern,
} from '~/lib/book/search/PersianPattern';
import { PartState } from '~/lib/request/LazyPart';

export interface ResearchReaderProps {
    readonly back: BackLink;
    readonly entry: null | ResearchIndexEntry;
    readonly highlight: null | {
        readonly mode: MatchMode;
        readonly query: string;
    };
    readonly id: string;
    readonly isTocBeside: boolean;
    readonly neighbours: Neighbours | null;
    readonly onNavigate: (line: number) => void;
    readonly onSearchClear: () => void;
    readonly target: ReaderTarget;
}

export const FIRST_RENDER_MEASURE = 'research:first-render';

const TEXT_LINES = 10;
const CONTENTS_LINES = ['w-4/5', 'w-3/5', 'w-2/3', 'w-4/5', 'w-1/2', 'w-3/5'];

export function ResearchReader({
    back,
    entry,
    highlight,
    id,
    isTocBeside,
    neighbours,
    onNavigate,
    onSearchClear,
    target,
}: ResearchReaderProps) {
    const t = useTranslations('research');
    const loaded = useResearchDocument(id);
    const view = useLazyPart(documentView);
    const expression = useMemo(
        () =>
            highlight === null
                ? null
                : (PersianPattern.compile(
                      highlight.query,
                      highlight.mode,
                  )?.toRegExp() ?? null),
        [highlight],
    );
    if (loaded.state === LoadState.Ready && view.state === PartState.Ready) {
        const { kind } = loaded.value;
        const { part: DocumentView } = view;
        return (
            <Profiler id={id} key={id} onRender={measureFirstRender}>
                <DocumentView
                    back={back}
                    document={loaded.value}
                    isTocBeside={isTocBeside}
                    kindLabel={t(RESEARCH_KIND_LABELS[kind])}
                    neighbours={neighbours}
                    onNavigate={onNavigate}
                    search={
                        highlight && expression
                            ? {
                                  expression,
                                  onClear: onSearchClear,
                                  query: highlight.query,
                              }
                            : null
                    }
                    target={target}
                    words={entry?.words ?? null}
                />
            </Profiler>
        );
    }
    if (loaded.state === LoadState.Missing) {
        return (
            <ResearchMessage
                action={<BackButton back={back} />}
                description={t('reader.notFoundHint')}
                icon={<FileQuestionIcon />}
                title={t('reader.notFound')}
            />
        );
    }
    if (loaded.state === LoadState.Failed) {
        return (
            <ResearchFailure
                action={<BackButton back={back} />}
                failure={loaded.failure}
                onRetry={loaded.reload}
                title={t('reader.failed')}
            />
        );
    }
    if (view.state === PartState.Failed) {
        return (
            <FailedLoad
                action={<BackButton back={back} />}
                failure={null}
                onRetry={() => {
                    void retryPart(documentView);
                }}
                title={t('reader.failed')}
            />
        );
    }
    return <LoadingDocument back={back} isTocBeside={isTocBeside} />;
}

function LoadingDocument({
    back,
    isTocBeside,
}: Readonly<{ back: BackLink; isTocBeside: boolean }>) {
    const t = useTranslations('research.reader');
    return (
        <div
            aria-busy="true"
            aria-label={t('loading')}
            className="flex min-h-0 flex-1"
            role="status"
        >
            <div className="flex min-w-0 flex-1 flex-col">
                <ReaderBar back={back}>
                    <Skeleton className="h-8 w-28" />
                </ReaderBar>
                <div
                    className="@container min-h-0 flex-1 overflow-hidden"
                    dir="rtl"
                >
                    <div className="px-4 pt-6 @2xl:px-6">
                        <div className="mx-auto flex max-w-text flex-col gap-4">
                            <Skeleton className="h-10 w-2/3" />
                            <Skeleton className="h-5 w-48" />
                            <div className="mb-2 border-b" />
                            <Skeleton className="h-4 w-1/2" />
                            <SkeletonText lines={TEXT_LINES} />
                        </div>
                    </div>
                </div>
            </div>
            {isTocBeside ? (
                <div className="w-72 shrink-0 border-s" dir="rtl">
                    <div className="flex h-12 items-center border-b px-4">
                        <Skeleton className="h-4 w-32" />
                    </div>
                    <div className="flex flex-col gap-5 px-4 py-5">
                        {CONTENTS_LINES.map((width, line) => (
                            <Skeleton
                                className={`h-4 ${width}`}
                                key={String(line)}
                            />
                        ))}
                    </div>
                </div>
            ) : null}
        </div>
    );
}

const measureFirstRender: ProfilerOnRenderCallback = (
    id,
    phase,
    _spent,
    _whole,
    start,
    end,
) => {
    if (phase !== 'mount') return;
    performance.measure(FIRST_RENDER_MEASURE, { detail: { id }, end, start });
};
