'use client';

import {
    ArrowDownToLineIcon,
    ArrowUpToLineIcon,
    ChevronsDownIcon,
    ChevronsUpIcon,
    FilePenLineIcon,
    KeyboardIcon,
    type LucideIcon,
    MaximizeIcon,
    MinimizeIcon,
    PanelLeftIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { ViewMode } from '~/components/book/viewer/types';
import type { FullscreenHandle } from '~/hooks/useFullscreen';

import { MenuKeys } from '~/components/book/MenuKeys';
import { ToolbarMenu } from '~/components/book/ToolbarMenu';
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
    readonly className?: string;
    readonly editHref: null | string;
    readonly fullscreen: FullscreenHandle;
    readonly isRailOpen: boolean;
    readonly isReady: boolean;
    readonly mode: ViewMode;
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

export function ViewerMoreMenu({
    className,
    editHref,
    fullscreen,
    isRailOpen,
    isReady,
    mode,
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
    return (
        <ToolbarMenu
            blocks={({ isHidden }) => {
                const hasChapters = isHidden(ViewerTool.Chapters);
                const hasSections = isHidden(ViewerTool.Sections);
                const hasThumbnails = isHidden(ViewerTool.Thumbnails);
                const hasFullscreen = isHidden(ViewerTool.Fullscreen);
                const hasShortcuts = isHidden(ViewerTool.Shortcuts);
                const hiddenEditHref = isHidden(ViewerTool.EditPage)
                    ? editHref
                    : null;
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
                                            icon={ChevronsUpIcon}
                                            label={t('pages.previousChapter')}
                                            onSelect={
                                                isReady
                                                    ? onPreviousChapter
                                                    : null
                                            }
                                        />
                                        <ActionItem
                                            command={ViewerCommand.NextChapter}
                                            icon={ChevronsDownIcon}
                                            label={t('pages.nextChapter')}
                                            onSelect={
                                                isReady ? onNextChapter : null
                                            }
                                        />
                                    </>
                                ) : null}
                                {hasSections ? (
                                    <>
                                        <ActionItem
                                            icon={ArrowUpToLineIcon}
                                            label={t('toolbar.previousSection')}
                                            onSelect={
                                                isReady
                                                    ? onPreviousSection
                                                    : null
                                            }
                                        />
                                        <ActionItem
                                            icon={ArrowDownToLineIcon}
                                            label={t('toolbar.nextSection')}
                                            onSelect={
                                                isReady ? onNextSection : null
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
                                    if (isViewMode(value)) onModeChange(value);
                                }}
                                value={mode}
                            >
                                <DropdownMenuLabel>
                                    {t('layout.label')}
                                </DropdownMenuLabel>
                                {VIEW_MODE_OPTIONS.map(
                                    ({ icon: Icon, label, mode: value }) => (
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
                                {PAGE_SCOPE_OPTIONS.map(({ scope, title }) => (
                                    <DropdownMenuRadioItem
                                        key={scope}
                                        value={scope}
                                    >
                                        {t(title)}
                                    </DropdownMenuRadioItem>
                                ))}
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
                                        onCheckedChange={onRailChange}
                                    >
                                        <PanelLeftIcon className="text-muted-foreground rtl:rotate-180" />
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
                                        command={ViewerCommand.ToggleFullscreen}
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
                                {hiddenEditHref === null ? null : (
                                    <DropdownMenuItem asChild>
                                        <Link href={hiddenEditHref}>
                                            <FilePenLineIcon />
                                            {t('toolbar.editPage')}
                                        </Link>
                                    </DropdownMenuItem>
                                )}
                                {hasShortcuts ? (
                                    <ActionItem
                                        command={ViewerCommand.ShowShortcuts}
                                        icon={KeyboardIcon}
                                        label={t('shortcuts.title')}
                                        onSelect={onShowShortcuts}
                                    />
                                ) : null}
                            </>
                        ),
                        isShown:
                            hasThumbnails ||
                            hasFullscreen ||
                            hasShortcuts ||
                            hiddenEditHref !== null,
                        key: 'view',
                    },
                ];
            }}
            className={className}
            label={t('toolbar.more')}
        />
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
            className="pe-8"
            disabled={onSelect === null}
            onSelect={onSelect ?? undefined}
        >
            <Icon />
            {label}
            {command ? <MenuKeys keys={shortcutKeys(command)} /> : null}
        </DropdownMenuItem>
    );
}
