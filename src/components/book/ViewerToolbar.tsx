'use client';

import { cn } from 'cn';
import {
    FilePenLineIcon,
    LayoutGridIcon,
    MaximizeIcon,
    MinimizeIcon,
    SectionIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { ChapterSteps } from '~/components/book/bookLocation';
import {
    DownloadMenu,
    type DownloadMenuProps,
    type ExportLink,
    type PageRangeChoice,
} from '~/components/book/DownloadMenu';
import { PageControls } from '~/components/book/PageControls';
import { PageScopeToggle } from '~/components/book/PageScopeToggle';
import { printPdf } from '~/components/book/printPdf';
import { usePageSteps } from '~/components/book/usePageSteps';
import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import {
    type ViewerState,
    ViewerStatus,
    type ViewMode,
} from '~/components/book/viewer/types';
import { ViewerMoreMenu } from '~/components/book/ViewerMoreMenu';
import {
    TOOL_PLACE,
    ViewerTool,
    ZOOM_PLACE,
} from '~/components/book/viewerOptions';
import { ViewModeToggle } from '~/components/book/ViewModeToggle';
import { ZoomControl } from '~/components/book/ZoomControl';
import { ControlButton } from '~/components/toolbar/ControlButton';
import { Button } from '~/components/ui/button';
import { ButtonGroup, ButtonGroupText } from '~/components/ui/button-group';
import { toast } from '~/components/ui/toast';
import { Toggle } from '~/components/ui/toggle';
import { IconTooltip } from '~/components/ui/tooltip';
import { useFailureToast } from '~/hooks/useFailureToast';
import type { FullscreenHandle } from '~/hooks/useFullscreen';
import type { SectionSteps } from '~/lib/book/outlineTree';
import type { PageScope } from '~/lib/book/pageScope';
import { Link } from '~/lib/i18n/navigation';

export interface ViewerToolbarProps {
    readonly controller: null | PdfViewerController;
    readonly download: null | PdfDownload;
    readonly editHref: null | string;
    readonly fullscreen: FullscreenHandle;
    readonly isRailOpen: boolean;
    readonly onPageScopeChange: (scope: PageScope) => void;
    readonly onRailChange: (isOpen: boolean) => void;
    readonly onShowShortcuts: () => void;
    readonly page: number;
    readonly pageCount: number;
    readonly pageScope: null | PageScope;
    readonly sections: null | SectionSteps;
    readonly state: ViewerState;
    readonly steps: ChapterSteps | null;
}

interface PdfDownload {
    readonly exports: readonly ExportLink[];
    readonly fileName: string;
    readonly href: string;
    readonly range: null | PageRangeChoice;
}

export function ViewerToolbar({
    controller,
    download,
    editHref,
    fullscreen,
    isRailOpen,
    onPageScopeChange,
    onRailChange,
    onShowShortcuts,
    page,
    pageCount,
    pageScope,
    sections,
    state,
    steps,
}: ViewerToolbarProps) {
    const t = useTranslations('book');
    const showFailure = useFailureToast();
    const isReady = state.status === ViewerStatus.Ready;
    const goTo = (page: null | number) =>
        page === null || !controller
            ? null
            : () => {
                  controller.goTo({ page });
              };
    const goToSection = (target: null | SectionSteps['next']) =>
        target === null || !controller
            ? null
            : () => {
                  controller.goTo(target);
              };
    const onNextChapter = goTo(steps?.next ?? null);
    const onPreviousChapter = goTo(steps?.previous ?? null);
    const onNextSection = goToSection(sections?.next ?? null);
    const onPreviousSection = goToSection(sections?.previous ?? null);
    const canStepSection =
        isReady && (onNextSection !== null || onPreviousSection !== null);
    const onModeChange = (mode: ViewMode) => {
        controller?.setMode(mode);
    };
    const { icons, startsWithNext } = usePageSteps(state.mode);
    const print = async (href: string) => {
        const notice = toast.info(t('download.preparingPrint'), {
            duration: Infinity,
        });
        try {
            await printPdf(href, t('download.printFrame'));
        } catch (error) {
            showFailure(error);
        } finally {
            toast.dismiss(notice);
        }
    };
    const downloadProps: DownloadMenuProps = {
        exports: download?.exports ?? [],
        fileName: download?.fileName ?? '',
        href: download?.href ?? null,
        onPrint: (href) => {
            void print(href);
        },
        range: download?.range ?? null,
    };
    const nextSection = (
        <ControlButton
            disabled={!isReady}
            icon={icons.next}
            label={t('toolbar.nextSection')}
            onClick={onNextSection}
        />
    );
    const previousSection = (
        <ControlButton
            disabled={!isReady}
            icon={icons.previous}
            label={t('toolbar.previousSection')}
            onClick={onPreviousSection}
        />
    );
    return (
        <div
            aria-label={t('toolbar.label')}
            className="@container no-scrollbar h-12 shrink-0 overflow-x-auto overflow-y-hidden border-b bg-background"
            role="toolbar"
        >
            <div className="grid h-full w-max min-w-full grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-2 px-2 @md:toolbar-inset">
                <div className="flex items-center gap-2">
                    <IconTooltip label={t('thumbnails.label')} shortcut="T">
                        <Toggle
                            aria-keyshortcuts="T"
                            aria-label={t('thumbnails.label')}
                            className={cn(
                                'w-7 px-0 aria-pressed:bg-accent aria-pressed:text-accent-foreground dark:aria-pressed:bg-accent',
                                TOOL_PLACE[ViewerTool.Thumbnails],
                            )}
                            data-tool={ViewerTool.Thumbnails}
                            onClick={({ currentTarget }) => {
                                currentTarget.focus({ focusVisible: false });
                            }}
                            onPressedChange={onRailChange}
                            pressed={isRailOpen}
                            size="sm"
                            variant="outline"
                        >
                            <LayoutGridIcon className="size-4" />
                        </Toggle>
                    </IconTooltip>
                    <ZoomControl
                        disabled={!isReady}
                        onZoom={(zoom) => {
                            controller?.setZoom(zoom);
                        }}
                        onZoomIn={() => controller?.zoomIn()}
                        onZoomOut={() => controller?.zoomOut()}
                        place={ZOOM_PLACE}
                        scale={state.scale}
                        zoom={state.zoom}
                    />
                    <ViewModeToggle
                        disabled={!isReady}
                        mode={state.mode}
                        onChange={onModeChange}
                    />
                </div>
                <PageControls
                    disabled={!isReady}
                    mode={state.mode}
                    onGoTo={(page) => {
                        controller?.goTo({ page });
                    }}
                    onNext={() => controller?.next()}
                    onNextChapter={onNextChapter}
                    onPrevious={() => controller?.previous()}
                    onPreviousChapter={onPreviousChapter}
                    page={page}
                    pageCount={pageCount}
                />
                <div className="flex items-center justify-end gap-2">
                    {pageScope === null ? null : (
                        <PageScopeToggle
                            onChange={onPageScopeChange}
                            scope={pageScope}
                        />
                    )}
                    <ButtonGroup
                        aria-label={t('toolbar.sections')}
                        className={TOOL_PLACE[ViewerTool.Sections]}
                        data-tool={ViewerTool.Sections}
                    >
                        <ButtonGroupText
                            className={cn(
                                'px-1.5 text-muted-foreground',
                                !canStepSection && 'opacity-50',
                            )}
                        >
                            <SectionIcon aria-hidden className="size-3.5" />
                        </ButtonGroupText>
                        {startsWithNext ? nextSection : previousSection}
                        {startsWithNext ? previousSection : nextSection}
                    </ButtonGroup>
                    {fullscreen.isSupported ? (
                        <ControlButton
                            className={TOOL_PLACE[ViewerTool.Fullscreen]}
                            disabled={false}
                            icon={
                                fullscreen.isFullscreen
                                    ? MinimizeIcon
                                    : MaximizeIcon
                            }
                            label={t(
                                fullscreen.isFullscreen
                                    ? 'toolbar.exitFullscreen'
                                    : 'toolbar.fullscreen',
                            )}
                            onClick={fullscreen.toggle}
                            shortcut="F"
                            tool={ViewerTool.Fullscreen}
                        />
                    ) : null}
                    <EditButton href={editHref} />
                    <DownloadMenu
                        {...downloadProps}
                        className={TOOL_PLACE[ViewerTool.Download]}
                    />
                    <ViewerMoreMenu
                        download={downloadProps}
                        editHref={editHref}
                        fullscreen={fullscreen}
                        isDimmed={state.dimmed}
                        isRailOpen={isRailOpen}
                        isReady={isReady}
                        mode={state.mode}
                        onDimmedChange={(isDimmed) => {
                            controller?.setDimmed(isDimmed);
                        }}
                        onModeChange={onModeChange}
                        onNextChapter={onNextChapter}
                        onNextSection={onNextSection}
                        onPageScopeChange={onPageScopeChange}
                        onPreviousChapter={onPreviousChapter}
                        onPreviousSection={onPreviousSection}
                        onRailChange={onRailChange}
                        onShowShortcuts={onShowShortcuts}
                        pageScope={pageScope}
                    />
                </div>
            </div>
        </div>
    );
}

function EditButton({ href }: Readonly<{ href: null | string }>) {
    const t = useTranslations('book.toolbar');
    const place = TOOL_PLACE[ViewerTool.EditPage];
    if (href === null) {
        return (
            <ControlButton
                className={place}
                disabled
                icon={FilePenLineIcon}
                label={t('editPage')}
                onClick={null}
                tool={ViewerTool.EditPage}
            />
        );
    }
    return (
        <IconTooltip label={t('editPage')}>
            <Button asChild className={place} size="icon-sm" variant="outline">
                <Link
                    aria-label={t('editPage')}
                    data-tool={ViewerTool.EditPage}
                    href={href}
                >
                    <FilePenLineIcon />
                </Link>
            </Button>
        </IconTooltip>
    );
}
