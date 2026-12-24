'use client';

import { cn } from 'cn';
import { ExternalLinkIcon, FileWarningIcon } from 'lucide-react';
import 'pdfjs-dist/web/pdf_viewer.css';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent } from 'react';

import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';

import { bookHref, pdfUrl } from '~/components/book/bookLocation';
import { ControlButton } from '~/components/book/ControlButton';
import { StalePdfNotice } from '~/components/book/StalePdfNotice';
import {
    ViewerStatus,
    ViewMode,
    type ViewSettings,
    ZoomPreset,
} from '~/components/book/viewer/types';
import { ViewerError } from '~/components/book/ViewerError';
import { ZoomControl } from '~/components/book/ZoomControl';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import { Skeleton } from '~/components/ui/skeleton';
import { Spinner } from '~/components/ui/spinner';
import { usePdfViewer } from '~/hooks/usePdfViewer';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

export interface PdfPaneProps {
    readonly page: null | number;
    readonly version: null | string;
}

const FOLLOW_DELAY_MS = 350;

export function PdfPane({ page, version }: PdfPaneProps) {
    const format = useFormat();
    const t = useTranslations('editor.pdf');
    const { controller, hostRef, state } = usePdfViewer({
        initialSettings: paneSettings,
    });
    const source = version ? pdfUrl(version) : null;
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
                                ? '@xs:inline-flex'
                                : '@min-[17.5rem]:inline-flex',
                        )}
                        variant="secondary"
                    >
                        {isReady
                            ? t('page', {
                                  page: format.number(state.page),
                                  total: format.number(state.pageCount),
                              })
                            : t('name')}
                    </Badge>
                    {state.reloading ? (
                        <Badge
                            className="hidden gap-1.5 @min-[11rem]:inline-flex"
                            variant="outline"
                        >
                            <Spinner className="size-3" />
                            <span className="sr-only @lg:not-sr-only">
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
                        <Button asChild size="icon-sm" variant="outline">
                            <Link
                                aria-label={t('open')}
                                href={bookHref({ page: state.page })}
                            >
                                <ExternalLinkIcon />
                            </Link>
                        </Button>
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
                {source === null ? (
                    <Empty className="absolute inset-0">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <FileWarningIcon />
                            </EmptyMedia>
                            <EmptyTitle>{t('empty.title')}</EmptyTitle>
                            <EmptyDescription>
                                {t('empty.description')}
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : null}
                {source === null ||
                isReady ||
                state.status === ViewerStatus.Failed ? null : (
                    <div className="absolute inset-0 flex justify-center bg-muted/50 pt-6">
                        <Skeleton className="aspect-[1/1.414] w-[calc(100%-2.5rem)] max-w-xl rounded-none bg-background" />
                    </div>
                )}
                {state.status === ViewerStatus.Failed ? (
                    <Empty className="absolute inset-0 bg-background">
                        <EmptyHeader>
                            <EmptyTitle>{t('failed')}</EmptyTitle>
                            <EmptyDescription>
                                <ViewerError
                                    error={state.error}
                                    errorStatus={state.errorStatus}
                                />
                            </EmptyDescription>
                        </EmptyHeader>
                        <ControlButton
                            disabled={false}
                            icon={FileWarningIcon}
                            label={t('retry')}
                            onClick={() => {
                                if (controller && source) {
                                    void controller.load(source, {
                                        page: page ?? 1,
                                    });
                                }
                            }}
                        />
                    </Empty>
                ) : null}
            </div>
        </section>
    );
}

function paneSettings(): ViewSettings {
    return { mode: ViewMode.Continuous, zoom: ZoomPreset.PageWidth };
}
