'use client';

import { cn } from 'cn';
import { FilesIcon, TextSearchIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { Reloadable } from '~/hooks/useLoaded';
import type { ResearchIndex } from '~/lib/book/research/researchIndex';

import {
    type DocumentList,
    ListPlace,
    ResearchDocuments,
} from '~/components/research/ResearchDocuments';
import { ResearchFailure } from '~/components/research/ResearchMessage';
import {
    ResearchSearchPanel,
    type ResearchSearchPanelProps,
} from '~/components/research/ResearchSearchPanel';
import { Skeleton } from '~/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { LoadState } from '~/hooks/useLoaded';

export enum ResearchPanel {
    Documents = 'documents',
    Search = 'search',
}

export interface ResearchBrowserProps {
    readonly index: Reloadable<ResearchIndex>;
    readonly list: DocumentList;
    readonly onPanelChange: (panel: ResearchPanel) => void;
    readonly openId: null | string;
    readonly panel: ResearchPanel;
    readonly place: ListPlace;
    readonly search: Omit<ResearchSearchPanelProps, 'place'>;
}

const PANELS: ReadonlySet<string> = new Set(Object.values(ResearchPanel));
const SKELETON_ROWS = 12;
const PANEL_CLASS =
    'relative flex min-h-0 flex-col focus-visible:ring-0 focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-20 focus-visible:after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-focus focus-visible:after:ring-inset data-[state=inactive]:hidden';
const ROOMY = '@max-xs:hidden';

export function ResearchBrowser({
    index,
    list,
    onPanelChange,
    openId,
    panel,
    place,
    search,
}: ResearchBrowserProps) {
    const t = useTranslations('research');
    const isBeside = place === ListPlace.Beside;
    const placeOf = (own: ResearchPanel) =>
        own === panel ? place : ListPlace.Hidden;
    return (
        <section
            aria-label={t('archive.label')}
            className={cn(
                'min-h-0 min-w-0 flex-col',
                place === ListPlace.Hidden ? 'hidden' : 'flex',
                isBeside
                    ? 'w-80 shrink-0 border-e [--card-spacing:--spacing(3)]'
                    : 'flex-1 [--card-spacing:--spacing(4)] lg:[--card-spacing:--spacing(6)]',
            )}
        >
            <Tabs
                className="min-h-0 flex-1 gap-0"
                onValueChange={(value) => {
                    if (isPanel(value)) onPanelChange(value);
                }}
                value={panel}
            >
                <div
                    className={cn(
                        '@container flex shrink-0 items-center px-(--card-spacing)',
                        isBeside ? 'h-12 border-b' : 'pt-4 lg:pt-6',
                    )}
                >
                    <TabsList className={cn('w-full', !isBeside && 'sm:w-fit')}>
                        <TabsTrigger value={ResearchPanel.Documents}>
                            <FilesIcon className={ROOMY} />
                            {t('tabs.documents')}
                        </TabsTrigger>
                        <TabsTrigger value={ResearchPanel.Search}>
                            <TextSearchIcon className={ROOMY} />
                            {t('tabs.search')}
                        </TabsTrigger>
                    </TabsList>
                </div>
                <TabsContent
                    className={PANEL_CLASS}
                    forceMount
                    value={ResearchPanel.Documents}
                >
                    {index.state === LoadState.Ready ? (
                        <ResearchDocuments
                            list={list}
                            openId={openId}
                            place={placeOf(ResearchPanel.Documents)}
                        />
                    ) : index.state === LoadState.Failed ? (
                        <ResearchFailure
                            failure={index.failure}
                            onRetry={index.reload}
                            title={t('archive.failed')}
                        />
                    ) : (
                        <LoadingDocuments />
                    )}
                </TabsContent>
                <TabsContent
                    className={PANEL_CLASS}
                    forceMount
                    value={ResearchPanel.Search}
                >
                    <ResearchSearchPanel
                        {...search}
                        place={placeOf(ResearchPanel.Search)}
                    />
                </TabsContent>
            </Tabs>
        </section>
    );
}

function isPanel(value: string): value is ResearchPanel {
    return PANELS.has(value);
}

function LoadingDocuments() {
    const t = useTranslations('research.archive');
    return (
        <div
            aria-busy="true"
            aria-label={t('loading')}
            className="@container min-h-0 flex-1 overflow-hidden"
            role="status"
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
        </div>
    );
}
