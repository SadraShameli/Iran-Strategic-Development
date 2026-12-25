'use client';

import { cn } from 'cn';
import { ExternalLinkIcon } from 'lucide-react';
import 'pdfjs-dist/web/pdf_viewer.css';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent } from 'react';

import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';

import { bookHref, pdfUrl } from '~/components/book/bookLocation';
import { PagePlaceholder } from '~/components/book/PagePlaceholder';
import { NoPdfYet, PdfFailed } from '~/components/book/PdfStates';
import { ReaderMemory } from '~/components/book/ReaderMemory';
import { StalePdfNotice } from '~/components/book/StalePdfNotice';
import {
    ViewerStatus,
    ViewMode,
    type ViewSettings,
    ZoomPreset,
} from '~/components/book/viewer/types';
import { ZoomControl } from '~/components/book/ZoomControl';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { IconTooltip } from '~/components/ui/tooltip';
import { usePdfViewer } from '~/hooks/usePdfViewer';
import { useSnapshot } from '~/hooks/useSnapshot';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

export interface PdfPaneProps {
    readonly page: null | number;
}

const FOLLOW_DELAY_MS = 350;

export function PdfPane({ page }: PdfPaneProps) {
    const { snapshot, status: snapshotStatus } = useSnapshot();
    const format = useFormat();
    const t = useTranslations('editor.pdf');
    const { controller, hostRef, state } = usePdfViewer({
        initialSettings: paneSettings,
    });
    const source = snapshot?.version ? pdfUrl(snapshot.version) : null;
    const isReady = state.status === ViewerStatus.Ready;

    const display = useEffectEvent(
        (viewer: PdfViewerController, pdf: string) => {
            if (viewer.getState().source === null) {
                void viewer.load(pdf, { page: page ?? 1 });
            } else {
                void viewer.reloadKeepingPosition(pdf);
            }
        },
    );

    useEffect(() => {
        if (controller && source) display(controller, source);
    }, [controller, source]);

    useEffect(() => {
        if (!controller || page === null || !isReady) return;
        const timer = setTimeout(() => {
            if (controller.getState().page !== page) controller.goTo({ page });
        }, FOLLOW_DELAY_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [controller, isReady, page]);

    return (
        <section
            aria-label={t('preview')}
            className="flex h-full min-w-0 flex-col"
        >
            <div className="@container h-12 shrink-0 border-b">
                <div className="flex h-full items-center gap-1 px-1 @min-[10rem]:px-2 @min-[17.5rem]:gap-2 @min-[17.5rem]:px-3">
                    <Badge
                        className={cn(
                            'hidden tabular-nums',
                            state.reloading
                                ? '@min-[22rem]:inline-flex'
                                : '@min-[17.5rem]:inline-flex',
                        )}
                        variant="secondary"
                    >
                        {isReady ? (
                            <>
                                <span
                                    className={
                                        state.reloading
                                            ? '@xl:hidden'
                                            : '@sm:hidden'
                                    }
                                >
                                    {t('pageAlone', {
                                        page: format.number(state.page),
                                    })}
                                </span>
                                <span
                                    className={cn(
                                        'hidden',
                                        state.reloading
                                            ? '@xl:inline'
                                            : '@sm:inline',
                                    )}
                                >
                                    {t('page', {
                                        page: format.number(state.page),
                                        total: format.number(state.pageCount),
                                    })}
                                </span>
                            </>
                        ) : (
                            t('name')
                        )}
                    </Badge>
                    {state.reloading ? (
                        <Badge
                            className="hidden gap-1.5 @min-[11rem]:inline-flex"
                            variant="outline"
                        >
                            <Spinner className="size-3" />
                            <span className="sr-only @xl:not-sr-only">
                                {t('updating')}
                            </span>
                        </Badge>
                    ) : null}
                    <div className="ms-auto flex shrink-0 items-center gap-1 @min-[17.5rem]:gap-2">
                        <ZoomControl
                            disabled={!isReady}
                            onZoom={(zoom) => {
                                controller?.setZoom(zoom);
                            }}
                            onZoomIn={() => controller?.zoomIn()}
                            onZoomOut={() => controller?.zoomOut()}
                            scale={state.scale}
                            zoom={state.zoom}
                        />
                        <IconTooltip label={t('open')}>
                            <Button asChild size="icon-sm" variant="outline">
                                <Link
                                    aria-label={t('open')}
                                    href={bookHref({ page: state.page })}
                                >
                                    <ExternalLinkIcon />
                                </Link>
                            </Button>
                        </IconTooltip>
                    </div>
                </div>
            </div>
            <div className="relative min-h-0 flex-1">
                <div
                    className="absolute inset-0"
                    data-state={state.status}
                    data-testid="editor-pdf"
                    dir="ltr"
                    ref={hostRef}
                />
                <StalePdfNotice
                    onRetry={() => {
                        if (source) {
                            void controller?.reloadKeepingPosition(source);
                        }
                    }}
                    state={state}
                />
                {snapshot === null &&
                snapshotStatus !== SnapshotStatus.Loading ? (
                    <div className="absolute inset-0 flex overflow-y-auto">
                        <SnapshotEmptyState status={snapshotStatus} />
                    </div>
                ) : snapshot !== null && source === null ? (
                    <NoPdfYet />
                ) : state.status === ViewerStatus.Failed ? (
                    <PdfFailed
                        failure={state.failure}
                        onRetry={() => {
                            if (controller && source) {
                                void controller.load(source, {
                                    page: page ?? 1,
                                });
                            }
                        }}
                    />
                ) : isReady ? null : (
                    <PagePlaceholder mode={state.mode} zoom={state.zoom} />
                )}
            </div>
        </section>
    );
}

function paneSettings(): ViewSettings {
    return {
        dimmed: ReaderMemory.browser().isDimmed(),
        mode: ViewMode.Continuous,
        zoom: ZoomPreset.PageWidth,
    };
}
