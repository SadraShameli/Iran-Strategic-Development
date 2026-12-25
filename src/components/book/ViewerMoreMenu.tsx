'use client';

import { cn } from 'cn';
import {
    FilePenLineIcon,
    KeyboardIcon,
    LayoutGridIcon,
    type LucideIcon,
    MaximizeIcon,
    MinimizeIcon,
    SunDimIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useState } from 'react';

import type { ViewMode } from '~/components/book/viewer/types';
import type { FullscreenHandle } from '~/hooks/useFullscreen';

import {
    DownloadItems,
    type DownloadMenuProps,
    PageRangeDialog,
} from '~/components/book/DownloadMenu';
import { usePageSteps } from '~/components/book/usePageSteps';
import {
    shortcutKeys,
    ViewerCommand,
} from '~/components/book/viewer/shortcuts';
import { isViewMode } from '~/components/book/viewer/viewMode';
import {
    PAGE_SCOPE_OPTIONS,
    VIEW_MODE_OPTIONS,
    ViewerTool,
} from '~/components/book/viewerOptions';
import { MenuKeys } from '~/components/toolbar/MenuKeys';
import { ToolbarMenu } from '~/components/toolbar/ToolbarMenu';
import {
    DropdownMenuCheckboxItem,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
} from '~/components/ui/dropdown-menu';
import { isPageScope, type PageScope } from '~/lib/book/pageScope';
import { Link } from '~/lib/i18n/navigation';

export interface ViewerMoreMenuProps {
    readonly download: DownloadMenuProps;
    readonly editHref: null | string;
    readonly fullscreen: FullscreenHandle;
    readonly isDimmed: boolean;
    readonly isRailOpen: boolean;
    readonly isReady: boolean;
    readonly mode: ViewMode;
    readonly onDimmedChange: (isDimmed: boolean) => void;
    readonly onModeChange: (mode: ViewMode) => void;
    readonly onNextChapter: (() => void) | null;
    readonly onNextSection: (() => void) | null;
    readonly onPageScopeChange: (scope: PageScope) => void;
    readonly onPreviousChapter: (() => void) | null;
    readonly onPreviousSection: (() => void) | null;
    readonly onRailChange: (isOpen: boolean) => void;
    readonly onShowShortcuts: () => void;
    readonly pageScope: null | PageScope;
}

const DARK_THEME = 'dark';

export function ViewerMoreMenu({
    download,
    editHref,
    fullscreen,
    isDimmed,
    isRailOpen,
    isReady,
    mode,
    onDimmedChange,
    onModeChange,
    onNextChapter,
    onNextSection,
    onPageScopeChange,
    onPreviousChapter,
    onPreviousSection,
    onRailChange,
    onShowShortcuts,
    pageScope,
}: ViewerMoreMenuProps) {
    const t = useTranslations('book');
    const { icons } = usePageSteps(mode);
    const { resolvedTheme } = useTheme();
    const [isChoosingRange, setIsChoosingRange] = useState(false);
    const { range } = download;
    return (
        <>
            <ToolbarMenu
                blocks={({ isHidden, openAfterClose }) => {
                    const hasChapters = isHidden(ViewerTool.Chapters);
                    const hasSections = isHidden(ViewerTool.Sections);
                    const hasThumbnails = isHidden(ViewerTool.Thumbnails);
                    const hasFullscreen = isHidden(ViewerTool.Fullscreen);
                    const hasEdit = isHidden(ViewerTool.EditPage);
                    return [
                        {
                            content: (
                                <>
                                    {hasChapters ? (
                                        <>
                                            <ActionItem
                                                command={
                                                    ViewerCommand.PreviousChapter
                                                }
                                                icon={icons.previousChapter}
                                                label={t(
                                                    'pages.previousChapter',
                                                )}
                                                onSelect={
                                                    isReady
                                                        ? onPreviousChapter
                                                        : null
                                                }
                                            />
                                            <ActionItem
                                                command={
                                                    ViewerCommand.NextChapter
                                                }
                                                icon={icons.nextChapter}
                                                label={t('pages.nextChapter')}
                                                onSelect={
                                                    isReady
                                                        ? onNextChapter
                                                        : null
                                                }
                                            />
                                        </>
                                    ) : null}
                                    {hasSections ? (
                                        <>
                                            <ActionItem
                                                icon={icons.previous}
                                                label={t(
                                                    'toolbar.previousSection',
                                                )}
                                                onSelect={
                                                    isReady
                                                        ? onPreviousSection
                                                        : null
                                                }
                                            />
                                            <ActionItem
                                                icon={icons.next}
                                                label={t('toolbar.nextSection')}
                                                onSelect={
                                                    isReady
                                                        ? onNextSection
                                                        : null
                                                }
                                            />
                                        </>
                                    ) : null}
                                </>
                            ),
                            isShown: hasChapters || hasSections,
                            key: 'steps',
                        },
                        {
                            content: (
                                <DropdownMenuRadioGroup
                                    aria-label={t('layout.label')}
                                    onValueChange={(value) => {
                                        if (isViewMode(value))
                                            onModeChange(value);
                                    }}
                                    value={mode}
                                >
                                    <DropdownMenuLabel>
                                        {t('layout.label')}
                                    </DropdownMenuLabel>
                                    {VIEW_MODE_OPTIONS.map(
                                        ({
                                            icon: Icon,
                                            label,
                                            mode: value,
                                        }) => (
                                            <DropdownMenuRadioItem
                                                disabled={!isReady}
                                                key={value}
                                                value={value}
                                            >
                                                <Icon className="text-muted-foreground" />
                                                {t(label)}
                                            </DropdownMenuRadioItem>
                                        ),
                                    )}
                                </DropdownMenuRadioGroup>
                            ),
                            isShown: isHidden(ViewerTool.Layout),
                            key: 'layout',
                        },
                        {
                            content: (
                                <DropdownMenuRadioGroup
                                    aria-label={t('scope.label')}
                                    onValueChange={(value) => {
                                        if (isPageScope(value))
                                            onPageScopeChange(value);
                                    }}
                                    value={pageScope ?? undefined}
                                >
                                    <DropdownMenuLabel>
                                        {t('scope.label')}
                                    </DropdownMenuLabel>
                                    {PAGE_SCOPE_OPTIONS.map(
                                        ({ icon: Icon, scope, title }) => (
                                            <DropdownMenuRadioItem
                                                key={scope}
                                                value={scope}
                                            >
                                                <Icon className="text-muted-foreground" />
                                                {t(title)}
                                            </DropdownMenuRadioItem>
                                        ),
                                    )}
                                </DropdownMenuRadioGroup>
                            ),
                            isShown:
                                pageScope !== null &&
                                isHidden(ViewerTool.PageScope),
                            key: 'scope',
                        },
                        {
                            content: (
                                <>
                                    {hasThumbnails ? (
                                        <DropdownMenuCheckboxItem
                                            aria-keyshortcuts="T"
                                            checked={isRailOpen}
                                            onCheckedChange={(isOpen) => {
                                                openAfterClose(() => {
                                                    onRailChange(isOpen);
                                                });
                                            }}
                                        >
                                            <LayoutGridIcon className="text-muted-foreground" />
                                            {t('thumbnails.label')}
                                            <MenuKeys
                                                keys={shortcutKeys(
                                                    ViewerCommand.ToggleThumbnails,
                                                )}
                                            />
                                        </DropdownMenuCheckboxItem>
                                    ) : null}
                                    {hasFullscreen ? (
                                        <ActionItem
                                            command={
                                                ViewerCommand.ToggleFullscreen
                                            }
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
                                            onSelect={fullscreen.toggle}
                                        />
                                    ) : null}
                                    {hasEdit && editHref !== null ? (
                                        <DropdownMenuItem asChild>
                                            <Link href={editHref}>
                                                <FilePenLineIcon />
                                                {t('toolbar.editPage')}
                                            </Link>
                                        </DropdownMenuItem>
                                    ) : null}
                                    {hasEdit && editHref === null ? (
                                        <ActionItem
                                            icon={FilePenLineIcon}
                                            label={t('toolbar.editPage')}
                                            onSelect={null}
                                        />
                                    ) : null}
                                </>
                            ),
                            isShown: hasThumbnails || hasFullscreen || hasEdit,
                            key: 'view',
                        },
                        {
                            content: (
                                <DownloadItems
                                    {...download}
                                    onChooseRange={() => {
                                        openAfterClose(() => {
                                            setIsChoosingRange(true);
                                        });
                                    }}
                                />
                            ),
                            isShown:
                                download.href !== null &&
                                isHidden(ViewerTool.Download),
                            key: 'download',
                        },
                        {
                            content: (
                                <>
                                    {resolvedTheme === DARK_THEME ? (
                                        <DropdownMenuCheckboxItem
                                            checked={isDimmed}
                                            onCheckedChange={onDimmedChange}
                                        >
                                            <SunDimIcon className="text-muted-foreground" />
                                            {t('toolbar.dimmed')}
                                        </DropdownMenuCheckboxItem>
                                    ) : null}
                                    <ActionItem
                                        command={ViewerCommand.ShowShortcuts}
                                        icon={KeyboardIcon}
                                        label={t('shortcuts.title')}
                                        onSelect={() => {
                                            openAfterClose(onShowShortcuts);
                                        }}
                                    />
                                </>
                            ),
                            isShown: true,
                            key: 'always',
                        },
                    ];
                }}
                label={t('toolbar.more')}
            />
            {range && isChoosingRange ? (
                <PageRangeDialog
                    onClose={() => {
                        setIsChoosingRange(false);
                    }}
                    range={range}
                />
            ) : null}
        </>
    );
}

function ActionItem({
    command,
    icon: Icon,
    label,
    onSelect,
}: Readonly<{
    command?: ViewerCommand;
    icon: LucideIcon;
    label: string;
    onSelect: (() => void) | null;
}>) {
    return (
        <DropdownMenuItem
            className={cn(
                'pe-8',
                command === ViewerCommand.ShowShortcuts &&
                    'pointer-coarse:hidden',
            )}
            disabled={onSelect === null}
            onSelect={onSelect ?? undefined}
        >
            <Icon />
            {label}
            {command ? <MenuKeys keys={shortcutKeys(command)} /> : null}
        </DropdownMenuItem>
    );
}
