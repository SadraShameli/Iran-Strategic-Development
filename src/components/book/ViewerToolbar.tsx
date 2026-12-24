'use client';

import {
    ArrowDownToLineIcon,
    ArrowUpToLineIcon,
    FilePenLineIcon,
    KeyboardIcon,
    MaximizeIcon,
    MinimizeIcon,
    PanelLeftIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { ChapterSteps } from '~/components/book/bookLocation';
import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import type { FullscreenHandle } from '~/hooks/useFullscreen';
import type { SectionSteps } from '~/lib/book/outlineTree';
import type { PageScope } from '~/lib/book/pageScope';

import { ControlButton } from '~/components/book/ControlButton';
import {
    DownloadMenu,
    type ExportLink,
    type PageRangeChoice,
} from '~/components/book/DownloadMenu';
import { PageControls } from '~/components/book/PageControls';
import { PageScopeToggle } from '~/components/book/PageScopeToggle';
import { printPdf } from '~/components/book/printPdf';
import {
    type ViewerState,
    ViewerStatus,
    type ViewMode,
} from '~/components/book/viewer/types';
import { ViewerMoreMenu } from '~/components/book/ViewerMoreMenu';
import { ViewerTool } from '~/components/book/viewerOptions';
import { ViewModeToggle } from '~/components/book/ViewModeToggle';
import { ZoomControl } from '~/components/book/ZoomControl';
import { Button } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import { Toggle } from '~/components/ui/toggle';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';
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
    pageCount,
    pageScope,
    sections,
    state,
    steps,
}: ViewerToolbarProps) {
    const t = useTranslations('book');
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
    const onModeChange = (mode: ViewMode) => {
        controller?.setMode(mode);
    };
    return (
        <div
            aria-label={t('toolbar.label')}
            className="@container h-12 shrink-0 border-b bg-background"
            role="toolbar"
        >
            <div className="flex h-full items-center gap-1 px-2 @min-[22rem]:gap-2 @md:px-3">
                <div className="hidden flex-1 items-center gap-2 @xl:flex">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Toggle
                                aria-keyshortcuts="T"
                                aria-label={t('thumbnails.label')}
                                className="w-7 px-0 aria-pressed:bg-accent aria-pressed:text-accent-foreground dark:aria-pressed:bg-accent"
                                data-tool={ViewerTool.Thumbnails}
                                onPressedChange={onRailChange}
                                pressed={isRailOpen}
                                size="sm"
                                variant="outline"
                            >
                                <PanelLeftIcon className="size-4 rtl:rotate-180" />
                            </Toggle>
                        </TooltipTrigger>
                        <TooltipContent>{t('thumbnails.label')}</TooltipContent>
                    </Tooltip>
                    <ViewModeToggle
                        className="hidden @3xl:flex"
                        disabled={!isReady}
                        mode={state.mode}
                        onChange={onModeChange}
                    />
                    {pageScope === null ? null : (
                        <PageScopeToggle
                            className="hidden @min-[60rem]:flex"
                            onChange={onPageScopeChange}
                            scope={pageScope}
                        />
                    )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    <ButtonGroup
                        aria-label={t('toolbar.sections')}
                        className="hidden @min-[60rem]:flex"
                        data-tool={ViewerTool.Sections}
                    >
                        <ControlButton
                            disabled={!isReady}
                            icon={ArrowUpToLineIcon}
                            label={t('toolbar.previousSection')}
                            onClick={onPreviousSection}
                        />
                        <ControlButton
                            disabled={!isReady}
                            icon={ArrowDownToLineIcon}
                            label={t('toolbar.nextSection')}
                            onClick={onNextSection}
                        />
                    </ButtonGroup>
                    <PageControls
                        disabled={!isReady}
                        onGoTo={(page) => {
                            controller?.goTo({ page });
                        }}
                        onNext={() => controller?.next()}
                        onNextChapter={onNextChapter}
                        onPrevious={() => controller?.previous()}
                        onPreviousChapter={onPreviousChapter}
                        page={state.page}
                        pageCount={pageCount}
                    />
                </div>
                <div className="flex flex-1 items-center justify-end gap-1 @min-[22rem]:gap-2">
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
                    {fullscreen.isSupported ? (
                        <ControlButton
                            className="hidden @xl:inline-flex"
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
                    {editHref ? (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    asChild
                                    className="hidden @3xl:inline-flex"
                                    size="icon-sm"
                                    variant="outline"
                                >
                                    <Link
                                        aria-label={t('toolbar.editPage')}
                                        data-tool={ViewerTool.EditPage}
                                        href={editHref}
                                    >
                                        <FilePenLineIcon />
                                    </Link>
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                {t('toolbar.editPage')}
                            </TooltipContent>
                        </Tooltip>
                    ) : null}
                    <DownloadMenu
                        exports={download?.exports ?? []}
                        fileName={download?.fileName ?? ''}
                        href={download?.href ?? null}
                        onPrint={(href) => {
                            printPdf(href, t('download.printFrame'));
                        }}
                        range={download?.range ?? null}
                    />
                    <ControlButton
                        className="hidden @min-[60rem]:inline-flex"
                        disabled={false}
                        icon={KeyboardIcon}
                        label={t('shortcuts.title')}
                        onClick={onShowShortcuts}
                        shortcut="?"
                        tool={ViewerTool.Shortcuts}
                    />
                    <ViewerMoreMenu
                        className="@min-[60rem]:hidden"
                        editHref={editHref}
                        fullscreen={fullscreen}
                        isRailOpen={isRailOpen}
                        isReady={isReady}
                        mode={state.mode}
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
