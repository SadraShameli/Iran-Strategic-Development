'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useState,
} from 'react';

import type { ChapterSteps } from '~/components/book/bookLocation';
import {
    chapterSteps,
    parseBookRequest,
    pdfUrl,
    startPage,
} from '~/components/book/bookLocation';
import { exportLinks } from '~/components/book/exportLinks';
import { HighlightBar } from '~/components/book/HighlightBar';
import { PagePlaceholder } from '~/components/book/PagePlaceholder';
import { PdfHost } from '~/components/book/PdfHost';
import { NoPdfYet, PdfFailed } from '~/components/book/PdfStates';
import { ReaderMemory } from '~/components/book/ReaderMemory';
import { ScopeStrip } from '~/components/book/ScopeStrip';
import { ShortcutsDialog } from '~/components/book/ShortcutsDialog';
import { StalePdfNotice } from '~/components/book/StalePdfNotice';
import { ThumbnailRail } from '~/components/book/ThumbnailRail';
import { ThumbnailSheet } from '~/components/book/ThumbnailSheet';
import { preloadPdfJs } from '~/components/book/viewer/PdfJsEngine';
import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import { ViewerCommand } from '~/components/book/viewer/shortcuts';
import {
    type PageWindows,
    ViewerStatus,
    type ViewSettings,
} from '~/components/book/viewer/types';
import { usePublishViewerController } from '~/components/book/ViewerProvider';
import { ViewerStrip } from '~/components/book/ViewerStrip';
import { ViewerToolbar } from '~/components/book/ViewerToolbar';
import { LongWait } from '~/components/moving/LongWait';
import { NoBookYet } from '~/components/snapshot/NoBookYet';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { Badge } from '~/components/ui/badge';
import { Spinner } from '~/components/ui/spinner';
import { clearSearchFromAddress, useBookAddress } from '~/hooks/useBookAddress';
import { useBookHistory } from '~/hooks/useBookHistory';
import { useFullscreen } from '~/hooks/useFullscreen';
import { HighlightStatus, useHighlight } from '~/hooks/useHighlight';
import { useHighlightJump } from '~/hooks/useHighlightJump';
import { useIsHydrated } from '~/hooks/useIsHydrated';
import { useIsScreen } from '~/hooks/useIsScreen';
import { usePdfViewer } from '~/hooks/usePdfViewer';
import { usePinchZoom } from '~/hooks/usePinchZoom';
import { useSnapshot } from '~/hooks/useSnapshot';
import {
    useViewerShortcuts,
    type ViewerCommandHandlers,
} from '~/hooks/useViewerShortcuts';
import { bookLeaves, bookStructure } from '~/lib/book/editing/bookStructure';
import { editHref, pageEditTarget } from '~/lib/book/editing/editTargets';
import { hasNoBook } from '~/lib/book/newBook';
import { Outline } from '~/lib/book/outline';
import { navTree, sectionSteps, sectionTargets } from '~/lib/book/outlineTree';
import { PageScope, scopedPages } from '~/lib/book/pageScope';
import { useFormat } from '~/lib/i18n/useFormat';

const HIGHLIGHT_WAIT_MS = 2000;
const PHONE = '(width < 48rem)';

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
    const isPhone = useIsScreen(PHONE);
    const [isRailOverPage, setIsRailOverPage] = useState(false);
    const isRailOpen = isPhone ? isRailOverPage : isHydrated && prefersRail;
    const isReady = state.status === ViewerStatus.Ready;
    const [pageScope, setPageScope] = useState(PageScope.All);
    const outline = useMemo(
        () => (snapshot ? Outline.fromSnapshot(snapshot) : null),
        [snapshot],
    );
    const historyRef = useBookHistory(controller, isReady);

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
    const shownPage = isReady
        ? state.page
        : (requestedPage ?? request.page ?? state.page);
    const isScoped = pageScope !== PageScope.All && highlightPdf === null;
    const windowPages =
        isScoped && outline
            ? scopedPages(outline.locate(shownPage), pageScope, bookPageCount)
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
        isReady && snapshot ? pageEditTarget(snapshot, state.page) : null;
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

    const jump = useHighlightJump(controller, {
        highlight,
        mode: request.mode,
        page: requestedPage,
        query: request.query,
        source: state.source,
    });
    useBookAddress(controller, {
        onFollow: jump.follow,
        onRead: (page) => {
            memory.rememberPage(page);
        },
        page: requestedPage,
        params,
        snapshot,
        state,
    });

    useEffect(() => {
        if (!controller) return;
        memory.rememberDimmed(state.dimmed);
        memory.rememberMode(state.mode);
        memory.rememberZoom(state.zoom);
    }, [controller, memory, state.dimmed, state.mode, state.zoom]);

    const setRail = useCallback(
        (isOpen: boolean) => {
            if (isPhone) {
                setIsRailOverPage(isOpen);
                return;
            }
            setPrefersRail(isOpen);
            memory.rememberThumbnails(isOpen);
        },
        [isPhone, memory],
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

    if (snapshot && hasNoBook(snapshot)) return <NoBookYet />;

    const clearHighlights = () => {
        jump.clear();
        clearSearchFromAddress(state.page);
    };

    const thumbnails = (
        <ThumbnailRail
            className={isPhone ? 'min-h-0 flex-1' : 'w-36 border-e bg-muted/30'}
            isDimmed={state.dimmed}
            onSelect={(page) => {
                controller?.goTo({ page });
                setIsRailOverPage(false);
            }}
            page={shownPage}
            pageAspect={state.pageAspect}
            pages={windowPages ?? { end: bookPageCount, start: 1 }}
            renderer={isReady ? controller : null}
            source={state.source}
        />
    );

    return (
        <div
            className={cn(
                'flex h-[calc(100svh-var(--header-height))] flex-col overflow-hidden bg-background [--bars-above:0px] md:h-[calc(100svh-var(--header-height)-1rem)] md:rounded-b-xl',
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
                              exports: isReady
                                  ? exportLinks(snapshot, state.page, t, format)
                                  : [],
                              fileName: `${snapshot.book.title}.pdf`,
                              href: pdfUrl(version),
                              range: isReady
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
                page={shownPage}
                pageCount={bookPageCount}
                pageScope={pageScope}
                sections={sections}
                state={state}
                steps={steps}
            />
            {request.query ? (
                <ViewerStrip>
                    <HighlightBar
                        count={highlight.result?.hits.length ?? 0}
                        index={jump.hitIndex}
                        onClear={clearHighlights}
                        onNext={() => {
                            jump.step(1);
                        }}
                        onPrevious={() => {
                            jump.step(-1);
                        }}
                        query={request.query}
                        status={
                            jump.isShowing
                                ? HighlightStatus.Ready
                                : highlight.status
                        }
                    />
                </ViewerStrip>
            ) : null}
            {windowPages ? (
                <ScopeStrip
                    onShowAll={() => {
                        setPageScope(PageScope.All);
                    }}
                    pages={windowPages}
                />
            ) : null}
            <div className="flex min-h-0 flex-1" ref={historyRef}>
                {isRailOpen && !isPhone ? thumbnails : null}
                <div className="relative min-w-0 flex-1" ref={pinchRef}>
                    <PdfHost
                        data-source={state.source ?? ''}
                        data-state={state.status}
                        data-testid="book-viewer"
                        ref={hostRef}
                    />
                    {(state.status === ViewerStatus.Idle ||
                        state.status === ViewerStatus.Loading) &&
                    (!snapshot || version) ? (
                        <>
                            <LongWait isWaiting />
                            <PagePlaceholder
                                mode={state.mode}
                                zoom={state.zoom}
                            />
                        </>
                    ) : null}
                    {snapshot && !version ? <NoPdfYet /> : null}
                    {state.status === ViewerStatus.Failed ? (
                        <PdfFailed
                            failure={state.failure}
                            onRetry={() => {
                                if (source && controller) {
                                    void controller.load(
                                        source,
                                        { page: requestedPage ?? 1 },
                                        firstPage,
                                        lastPage,
                                    );
                                }
                            }}
                        />
                    ) : null}
                    {state.reloading ? (
                        <Badge
                            className="pointer-events-none absolute inset-e-4 top-3 gap-1.5 shadow-sm"
                            variant="secondary"
                        >
                            <Spinner className="size-3" />
                            {t('viewer.loading')}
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
                </div>
            </div>
            <ThumbnailSheet
                isOpen={isPhone && isRailOverPage}
                onOpenChange={setIsRailOverPage}
            >
                {thumbnails}
            </ThumbnailSheet>
            <ShortcutsDialog
                isOpen={isShowingShortcuts}
                onOpenChange={setIsShowingShortcuts}
            />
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
    return {
        dimmed: memory.isDimmed(),
        mode: memory.mode(),
        zoom: memory.zoom(),
    };
}
