'use client';

import { cn } from 'cn';
import { FileWarningIcon, RefreshCwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import 'pdfjs-dist/web/pdf_viewer.css';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
    useState,
} from 'react';

import type { ChapterSteps } from '~/components/book/bookLocation';
import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';

import {
    BookParam,
    chapterSteps,
    parseBookRequest,
    pdfUrl,
    plainPageHref,
    startPage,
} from '~/components/book/bookLocation';
import { exportLinks } from '~/components/book/exportLinks';
import { HighlightBar } from '~/components/book/HighlightBar';
import { hitTarget, planHitJump } from '~/components/book/highlights';
import { ReaderMemory } from '~/components/book/ReaderMemory';
import { ShortcutsDialog } from '~/components/book/ShortcutsDialog';
import { StalePdfNotice } from '~/components/book/StalePdfNotice';
import { ThumbnailRail } from '~/components/book/ThumbnailRail';
import { preloadPdfJs } from '~/components/book/viewer/PdfJsEngine';
import { ViewerCommand } from '~/components/book/viewer/shortcuts';
import {
    type PageWindows,
    ViewerStatus,
    type ViewSettings,
} from '~/components/book/viewer/types';
import { ViewerError } from '~/components/book/ViewerError';
import { usePublishViewerController } from '~/components/book/ViewerProvider';
import { ViewerToolbar } from '~/components/book/ViewerToolbar';
import { useEditing } from '~/components/editor/EditingProvider';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { Badge } from '~/components/ui/badge';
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
import { Spinner } from '~/components/ui/spinner';
import { useBookHistory } from '~/hooks/useBookHistory';
import { useFullscreen } from '~/hooks/useFullscreen';
import { HighlightStatus, useHighlight } from '~/hooks/useHighlight';
import { useIsHydrated } from '~/hooks/useIsHydrated';
import { usePdfViewer } from '~/hooks/usePdfViewer';
import { usePinchZoom } from '~/hooks/usePinchZoom';
import { useSnapshot } from '~/hooks/useSnapshot';
import {
    useViewerShortcuts,
    type ViewerCommandHandlers,
} from '~/hooks/useViewerShortcuts';
import { bookLeaves, bookStructure } from '~/lib/book/editing/bookStructure';
import { editHref, pageEditTarget } from '~/lib/book/editing/editTargets';
import { historyState, historyTarget } from '~/lib/book/historyTarget';
import { Outline } from '~/lib/book/outline';
import { navTree, sectionSteps, sectionTargets } from '~/lib/book/outlineTree';
import { PageScope, scopedPages } from '~/lib/book/pageScope';
import { useFormat } from '~/lib/i18n/useFormat';

const URL_SYNC_DELAY_MS = 250;
const HIGHLIGHT_WAIT_MS = 2000;

interface PendingJump {
    readonly page: null | number;
}

export function BookView() {
    const t = useTranslations('book');
    const format = useFormat();
    const { snapshot, status: snapshotStatus } = useSnapshot();
    const params = useSearchParams();
    const request = useMemo(() => parseBookRequest(params), [params]);
    const memory = useMemo(() => ReaderMemory.browser(), []);
    const { controller, hostRef, state } = usePdfViewer({
        initialSettings: rememberedSettings,
    });
    usePublishViewerController(controller);
    const pinchRef = usePinchZoom(controller);
    const fullscreen = useFullscreen();
    const isHydrated = useIsHydrated();
    const [prefersRail, setPrefersRail] = useState(() =>
        memory.hasThumbnails(),
    );
    const [isShowingShortcuts, setIsShowingShortcuts] = useState(false);
    const [resumePage] = useState(() => memory.lastPage());
    const isRailOpen = isHydrated && prefersRail;
    const isReady = state.status === ViewerStatus.Ready;
    const [pageScope, setPageScope] = useState(PageScope.All);
    const outline = useMemo(
        () => (snapshot ? Outline.fromSnapshot(snapshot) : null),
        [snapshot],
    );
    const historyRef = useBookHistory(controller, isReady);
    const { isEnabled: isEditing } = useEditing();

    const version = snapshot?.version ?? null;
    const highlight = useHighlight(request.query, request.mode, version);
    const highlightPdf = highlight.result?.pdf ?? null;
    const [isHighlightOverdue, setIsHighlightOverdue] = useState(false);
    const isAwaitingHighlight =
        highlight.status === HighlightStatus.Loading &&
        highlightPdf === null &&
        state.source === null;
    const shownPdf =
        highlightPdf ??
        (isAwaitingHighlight && !isHighlightOverdue ? null : version);

    useEffect(() => {
        if (!isAwaitingHighlight) return;
        const timer = setTimeout(() => {
            setIsHighlightOverdue(true);
        }, HIGHLIGHT_WAIT_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [isAwaitingHighlight]);
    const requestedPage = snapshot
        ? startPage(request, snapshot, resumePage)
        : null;
    const bookPageCount = snapshot?.book.pageCount ?? state.pageCount;
    const isScoped = pageScope !== PageScope.All && highlightPdf === null;
    const windowPages =
        isScoped && outline
            ? scopedPages(
                  outline.locate(isReady ? state.page : (requestedPage ?? 1)),
                  pageScope,
                  bookPageCount,
              )
            : null;
    const source = shownPdf ? pdfUrl(shownPdf) : null;
    const firstPage = windowPages?.start ?? 1;
    const lastPage = windowPages?.end ?? null;
    const windows = useMemo<null | PageWindows>(() => {
        if (!isScoped || !outline || !version) return null;
        return (page) => {
            if (page < 1 || page > bookPageCount) return null;
            const pages = scopedPages(
                outline.locate(page),
                pageScope,
                bookPageCount,
            );
            return {
                first: pages.start,
                last: pages.end,
                source: pdfUrl(version),
            };
        };
    }, [bookPageCount, isScoped, outline, pageScope, version]);

    useEffect(() => {
        if (!controller) return;
        controller.setWindows(windows);
        return () => {
            controller.setWindows(null);
        };
    }, [controller, windows]);
    const leaves = useMemo(
        () => (snapshot ? bookLeaves(bookStructure(snapshot)) : []),
        [snapshot],
    );
    const steps = snapshot ? chapterSteps(leaves, state.page) : null;
    const sectionList = useMemo(
        () =>
            snapshot ? sectionTargets(navTree(bookStructure(snapshot))) : [],
        [snapshot],
    );
    const sections = snapshot ? sectionSteps(sectionList, state.page) : null;
    const editTarget =
        isEditing && isReady && snapshot
            ? pageEditTarget(snapshot, state.page)
            : null;
    const [hitIndex, setHitIndex] = useState<null | number>(null);
    const jumpAnchor = useRef<null | PendingJump>(null);

    useEffect(() => {
        void preloadPdfJs();
    }, []);

    const display = useEffectEvent(
        (viewer: PdfViewerController, pdf: string) => {
            if (viewer.getState().source === null) {
                void viewer.load(
                    pdf,
                    { page: requestedPage ?? 1 },
                    firstPage,
                    lastPage,
                );
            } else {
                void viewer.reloadKeepingPosition(pdf, firstPage, lastPage);
            }
        },
    );

    useEffect(() => {
        if (controller && source) display(controller, source);
    }, [controller, firstPage, lastPage, source]);

    const followUrl = useEffectEvent(
        (viewer: PdfViewerController, page: number) => {
            if (viewer.getState().page === page) return;
            viewer.show({ page });
            if (request.query) jumpAnchor.current = { page };
        },
    );

    useEffect(() => {
        if (controller && requestedPage !== null) {
            followUrl(controller, requestedPage);
        }
    }, [controller, requestedPage]);

    const armJump = useEffectEvent(() => {
        jumpAnchor.current = request.query ? { page: requestedPage } : null;
        setHitIndex(null);
    });

    useEffect(() => {
        armJump();
    }, [request.query, request.mode]);

    useEffect(() => {
        if (state.status !== ViewerStatus.Ready) return;
        const timer = setTimeout(() => {
            memory.rememberPage(state.page);
            replaceBookUrl((search) => {
                search.set(BookParam.Page, String(state.page));
                search.delete(BookParam.Chapter);
                search.delete(BookParam.Note);
            });
        }, URL_SYNC_DELAY_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [memory, state.page, state.status]);

    useEffect(() => {
        if (!controller) return;
        memory.rememberMode(state.mode);
        memory.rememberZoom(state.zoom);
    }, [controller, memory, state.mode, state.zoom]);

    const hits = highlight.result?.hits ?? null;
    const isShowingHighlight =
        highlightPdf !== null && state.source === pdfUrl(highlightPdf);

    useEffect(() => {
        const anchor = jumpAnchor.current;
        if (!controller || !hits || !isShowingHighlight || !anchor) return;
        jumpAnchor.current = null;
        const { index, target } = planHitJump(hits, anchor.page);
        setHitIndex(index);
        if (target) controller.show(target);
    }, [controller, hits, isShowingHighlight]);

    const setRail = useCallback(
        (isOpen: boolean) => {
            setPrefersRail(isOpen);
            memory.rememberThumbnails(isOpen);
        },
        [memory],
    );

    useViewerShortcuts({
        [ViewerCommand.ShowShortcuts]: () => {
            setIsShowingShortcuts(true);
        },
        [ViewerCommand.ToggleFullscreen]: fullscreen.isSupported
            ? fullscreen.toggle
            : undefined,
        [ViewerCommand.ToggleThumbnails]: () => {
            setRail(!isRailOpen);
        },
        ...(controller &&
            isReady &&
            readerCommands(controller, bookPageCount, steps)),
    });

    if (!snapshot && snapshotStatus !== SnapshotStatus.Loading) {
        return <SnapshotEmptyState status={snapshotStatus} />;
    }

    const stepHit = (direction: -1 | 1) => {
        if (!controller || !hits || hits.length === 0) return;
        const next =
            ((hitIndex ?? -direction) + direction + hits.length) % hits.length;
        const hit = hits[next];
        if (!hit) return;
        setHitIndex(next);
        controller.goTo(hitTarget(hit));
    };

    const clearHighlights = () => {
        jumpAnchor.current = null;
        setHitIndex(null);
        globalThis.history.replaceState(
            keptHistoryState(),
            '',
            plainPageHref(globalThis.location.href, state.page),
        );
    };

    return (
        <div
            className={cn(
                'flex h-[calc(100svh-var(--header-height))] flex-col overflow-hidden bg-background md:h-[calc(100svh-var(--header-height)-1rem)] md:rounded-b-xl',
                fullscreen.isFullscreen &&
                    'fixed inset-0 z-50 h-svh md:h-svh md:rounded-none',
            )}
            data-fullscreen={fullscreen.isFullscreen}
        >
            <ViewerToolbar
                controller={controller}
                download={
                    snapshot && version
                        ? {
                              exports:
                                  isEditing && isReady
                                      ? exportLinks(
                                            snapshot,
                                            state.page,
                                            t,
                                            format,
                                        )
                                      : [],
                              fileName: `${snapshot.book.title}.pdf`,
                              href: pdfUrl(version),
                              range:
                                  isEditing && isReady
                                      ? {
                                            end: state.page,
                                            pageCount: bookPageCount,
                                            start: state.page,
                                        }
                                      : null,
                          }
                        : null
                }
                editHref={
                    editTarget
                        ? editHref(editTarget.file, editTarget.line)
                        : null
                }
                fullscreen={fullscreen}
                isRailOpen={isRailOpen}
                onPageScopeChange={setPageScope}
                onRailChange={setRail}
                onShowShortcuts={() => {
                    setIsShowingShortcuts(true);
                }}
                pageCount={bookPageCount}
                pageScope={pageScope}
                sections={sections}
                state={state}
                steps={steps}
            />
            <div className="flex min-h-0 flex-1" ref={historyRef}>
                {isRailOpen ? (
                    <ThumbnailRail
                        onSelect={(page) => {
                            controller?.goTo({ page });
                        }}
                        page={state.page}
                        pageAspect={state.pageAspect}
                        pages={
                            windowPages ?? { end: state.pageCount, start: 1 }
                        }
                        renderer={isReady ? controller : null}
                        source={state.source}
                    />
                ) : null}
                <div className="relative min-w-0 flex-1" ref={pinchRef}>
                    <div
                        className="absolute inset-0"
                        data-source={state.source ?? ''}
                        data-state={state.status}
                        data-testid="book-viewer"
                        ref={hostRef}
                    />
                    {(state.status === ViewerStatus.Idle ||
                        state.status === ViewerStatus.Loading) &&
                    (!snapshot || version) ? (
                        <PagePlaceholder />
                    ) : null}
                    {snapshot && !version ? <NotCompiled /> : null}
                    {state.status === ViewerStatus.Failed ? (
                        <Empty className="absolute inset-0 bg-background">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <FileWarningIcon />
                                </EmptyMedia>
                                <EmptyTitle>{t('viewer.failed')}</EmptyTitle>
                                <EmptyDescription>
                                    <ViewerError
                                        error={state.error}
                                        errorStatus={state.errorStatus}
                                    />
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                <Button
                                    onClick={() => {
                                        if (source && controller) {
                                            void controller.load(
                                                source,
                                                { page: requestedPage ?? 1 },
                                                firstPage,
                                                lastPage,
                                            );
                                        }
                                    }}
                                    variant="outline"
                                >
                                    <RefreshCwIcon />
                                    {t('viewer.retry')}
                                </Button>
                            </EmptyContent>
                        </Empty>
                    ) : null}
                    {state.reloading ? (
                        <Badge
                            className="pointer-events-none absolute inset-e-4 top-3 gap-1.5 shadow-sm"
                            variant="secondary"
                        >
                            <Spinner className="size-3" />
                            {t('viewer.updating')}
                        </Badge>
                    ) : null}
                    <StalePdfNotice
                        onRetry={() => {
                            if (source) {
                                void controller?.reloadKeepingPosition(
                                    source,
                                    firstPage,
                                    lastPage,
                                );
                            }
                        }}
                        state={state}
                    />
                    {request.query ? (
                        <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-4">
                            <div className="pointer-events-auto max-w-full">
                                <HighlightBar
                                    count={hits?.length ?? 0}
                                    index={hitIndex}
                                    onClear={clearHighlights}
                                    onNext={() => {
                                        stepHit(1);
                                    }}
                                    onPrevious={() => {
                                        stepHit(-1);
                                    }}
                                    query={request.query}
                                    status={
                                        isShowingHighlight
                                            ? HighlightStatus.Ready
                                            : highlight.status
                                    }
                                />
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>
            <ShortcutsDialog
                isOpen={isShowingShortcuts}
                onOpenChange={setIsShowingShortcuts}
            />
        </div>
    );
}

function keptHistoryState(): ReturnType<typeof historyState> {
    return historyState(historyTarget(globalThis.history.state));
}

function NotCompiled() {
    const t = useTranslations('book');
    return (
        <Empty className="absolute inset-0">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <FileWarningIcon />
                </EmptyMedia>
                <EmptyTitle>{t('viewer.notCompiled')}</EmptyTitle>
                <EmptyDescription>
                    {t('viewer.notCompiledHint')}
                </EmptyDescription>
            </EmptyHeader>
        </Empty>
    );
}

function PagePlaceholder() {
    return (
        <div
            aria-busy
            className="absolute inset-0 flex justify-center overflow-hidden bg-muted/50 pt-6"
        >
            <Skeleton className="aspect-[1/1.414] w-[min(42rem,calc(100%-2.5rem))] rounded-none bg-background shadow-sm" />
        </div>
    );
}

function readerCommands(
    controller: PdfViewerController,
    pageCount: number,
    steps: ChapterSteps | null,
): ViewerCommandHandlers {
    const goTo = (page: null | number) =>
        page === null
            ? undefined
            : () => {
                  controller.goTo({ page });
              };
    return {
        [ViewerCommand.FirstPage]: goTo(1),
        [ViewerCommand.LastPage]: goTo(pageCount),
        [ViewerCommand.NextChapter]: goTo(steps?.next ?? null),
        [ViewerCommand.NextPage]: () => {
            controller.next();
        },
        [ViewerCommand.PreviousChapter]: goTo(steps?.previous ?? null),
        [ViewerCommand.PreviousPage]: () => {
            controller.previous();
        },
        [ViewerCommand.ZoomIn]: () => {
            controller.zoomIn();
        },
        [ViewerCommand.ZoomOut]: () => {
            controller.zoomOut();
        },
        [ViewerCommand.ZoomReset]: () => {
            controller.resetZoom();
        },
    };
}

function rememberedSettings(): ViewSettings {
    const memory = ReaderMemory.browser();
    return { mode: memory.mode(), zoom: memory.zoom() };
}

function replaceBookUrl(update: (params: URLSearchParams) => void): void {
    const url = new URL(globalThis.location.href);
    const before = url.search;
    update(url.searchParams);
    if (url.search !== before) {
        globalThis.history.replaceState(keptHistoryState(), '', url);
    }
}
