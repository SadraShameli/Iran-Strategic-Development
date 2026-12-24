'use client';

import {
    FileQuestionIcon,
    FileTextIcon,
    RefreshCwIcon,
    TriangleAlertIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useMemo } from 'react';

import { EndedLogin } from '~/components/access/EndedLogin';
import {
    type ReaderTarget,
    ResearchDocumentView,
} from '~/components/research/ResearchDocumentView';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import { Skeleton } from '~/components/ui/skeleton';
import { useResearchDocument } from '~/hooks/useResearchDocument';
import { LoadStatus } from '~/hooks/useResearchJson';
import {
    type MatchMode,
    PersianPattern,
} from '~/lib/book/search/PersianPattern';

export interface ResearchReaderProps {
    readonly highlight: null | {
        readonly mode: MatchMode;
        readonly query: string;
    };
    readonly id: null | string;
    readonly kindLabel: null | string;
    readonly onNavigate: (line: number) => void;
    readonly target: ReaderTarget;
    readonly words: null | number;
}

const SKELETON_LINES = [
    'w-2/3',
    'w-full',
    'w-11/12',
    'w-full',
    'w-4/5',
    'w-full',
    'w-3/4',
];

export function ResearchReader({
    highlight,
    id,
    kindLabel,
    onNavigate,
    target,
    words,
}: ResearchReaderProps) {
    const t = useTranslations('research');
    const loaded = useResearchDocument(id);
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
    if (id === null) {
        return (
            <ReaderMessage
                description={t('reader.chooseHint')}
                icon={<FileTextIcon />}
                title={t('reader.choose')}
            />
        );
    }
    const research = loaded.data?.id === id ? loaded.data : null;
    if (research !== null) {
        return (
            <ResearchDocumentView
                document={research}
                highlight={expression}
                key={research.id}
                kindLabel={kindLabel}
                onNavigate={onNavigate}
                target={target}
                words={words}
            />
        );
    }
    if (loaded.status === LoadStatus.Missing) {
        return (
            <ReaderMessage
                description={t.rich('reader.notFoundHint', {
                    id,
                    path: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
                })}
                icon={<FileQuestionIcon />}
                title={t('reader.notFound')}
            />
        );
    }
    if (loaded.status === LoadStatus.Failed) {
        return (
            <ReaderMessage
                action={
                    <Button onClick={loaded.reload} size="sm" variant="outline">
                        <RefreshCwIcon />
                        {t('archive.tryAgain')}
                    </Button>
                }
                description={
                    loaded.isSignedOut ? <EndedLogin /> : t('reader.failedHint')
                }
                icon={<TriangleAlertIcon />}
                title={t('reader.failed')}
            />
        );
    }
    return (
        <div
            aria-busy="true"
            aria-label={t('reader.loading')}
            className="flex flex-1 flex-col gap-3 p-6"
            role="status"
        >
            <Skeleton className="h-7 w-1/2" />
            {SKELETON_LINES.map((width, index) => (
                <Skeleton
                    className={`h-4 ${width}`}
                    key={`${String(index)}-${width}`}
                />
            ))}
        </div>
    );
}

function ReaderMessage({
    action,
    description,
    icon,
    title,
}: Readonly<{
    action?: ReactNode;
    description: ReactNode;
    icon: ReactNode;
    title: string;
}>) {
    return (
        <Empty className="flex-1">
            <EmptyHeader>
                <EmptyMedia variant="icon">{icon}</EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
            </EmptyHeader>
            {action ? <EmptyContent>{action}</EmptyContent> : null}
        </Empty>
    );
}
