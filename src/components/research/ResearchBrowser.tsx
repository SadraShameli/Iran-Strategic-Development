'use client';

import { cn } from 'cn';
import { FilesIcon, TextSearchIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { LoadingDocuments } from '~/components/research/OpeningResearch';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import type { Reloadable } from '~/hooks/useLoaded';
import { LoadState } from '~/hooks/useLoaded';
import type { ResearchIndex } from '~/lib/book/research/researchIndex';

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
const PANEL_CLASS =
    'relative flex min-h-0 flex-col focus-visible:outline-none focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-20 focus-visible:after:rounded-lg focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-focus data-[state=inactive]:hidden';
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
