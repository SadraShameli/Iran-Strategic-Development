'use client';

import {
    BoldIcon,
    Heading2Icon,
    Heading3Icon,
    HistoryIcon,
    ItalicIcon,
    ListIcon,
    ListOrderedIcon,
    type LucideIcon,
    PanelLeftIcon,
    PanelRightIcon,
    QuoteIcon,
    Redo2Icon,
    SaveIcon,
    SearchIcon,
    SpaceIcon,
    TableIcon,
    Undo2Icon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { MessageKey } from '~/lib/i18n/Translator';

import { ControlButton } from '~/components/book/ControlButton';
import { MenuKeys } from '~/components/book/MenuKeys';
import { ToolbarMenu } from '~/components/book/ToolbarMenu';
import { keyLabel, MOD_KEY } from '~/components/book/viewer/shortcuts';
import { SaveState } from '~/components/editor/EditorSession';
import { Button } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import { DropdownMenuItem } from '~/components/ui/dropdown-menu';
import { Kbd } from '~/components/ui/kbd';
import { Spinner } from '~/components/ui/spinner';
import { Toggle } from '~/components/ui/toggle';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';
import { useIsApplePlatform } from '~/hooks/useIsApplePlatform';
import { MarkdownCommand } from '~/lib/book/editing/markdownCommands';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

enum EditorTool {
    Blocks = 'blocks',
    Emphasis = 'emphasis',
    Headings = 'headings',
    Insert = 'insert',
}

export interface EditorToolbarProps {
    readonly canSave: boolean;
    readonly isLocked: boolean;
    readonly isPdfOpen: boolean;
    readonly onCommand: (command: MarkdownCommand) => void;
    readonly onHistory: () => void;
    readonly onPdfChange: (isOpen: boolean) => void;
    readonly onRedo: () => void;
    readonly onSave: () => void;
    readonly onSearch: () => void;
    readonly onUndo: () => void;
    readonly save: SaveState;
}

interface CommandButton {
    readonly command: MarkdownCommand;
    readonly icon: LucideIcon;
    readonly keys?: readonly string[];
    readonly label: MessageKey<'editor'>;
    readonly shortcut?: string;
}

interface CommandGroup {
    readonly className: string;
    readonly commands: readonly CommandButton[];
    readonly tool: EditorTool;
}

const SIDED_ICONS = {
    [TextDirection.LeftToRight]: {
        panel: PanelRightIcon,
        redo: Redo2Icon,
        undo: Undo2Icon,
    },
    [TextDirection.RightToLeft]: {
        panel: PanelLeftIcon,
        redo: Undo2Icon,
        undo: Redo2Icon,
    },
} as const;

const COMMAND_GROUPS: readonly CommandGroup[] = [
    {
        className: 'hidden @md:flex',
        commands: [
            {
                command: MarkdownCommand.Heading2,
                icon: Heading2Icon,
                label: 'toolbar.heading',
            },
            {
                command: MarkdownCommand.Heading3,
                icon: Heading3Icon,
                label: 'toolbar.subheading',
            },
        ],
        tool: EditorTool.Headings,
    },
    {
        className: 'hidden @md:flex',
        commands: [
            {
                command: MarkdownCommand.Bold,
                icon: BoldIcon,
                keys: [MOD_KEY, 'B'],
                label: 'toolbar.bold',
                shortcut: 'Control+B',
            },
            {
                command: MarkdownCommand.Italic,
                icon: ItalicIcon,
                keys: [MOD_KEY, 'I'],
                label: 'toolbar.italic',
                shortcut: 'Control+I',
            },
        ],
        tool: EditorTool.Emphasis,
    },
    {
        className: 'hidden @xl:flex',
        commands: [
            {
                command: MarkdownCommand.Quote,
                icon: QuoteIcon,
                label: 'toolbar.quote',
            },
            {
                command: MarkdownCommand.BulletList,
                icon: ListIcon,
                label: 'toolbar.bulletList',
            },
            {
                command: MarkdownCommand.NumberedList,
                icon: ListOrderedIcon,
                label: 'toolbar.numberedList',
            },
        ],
        tool: EditorTool.Blocks,
    },
    {
        className: 'hidden @xl:flex',
        commands: [
            {
                command: MarkdownCommand.Table,
                icon: TableIcon,
                label: 'toolbar.table',
            },
            {
                command: MarkdownCommand.HalfSpace,
                icon: SpaceIcon,
                label: 'toolbar.halfSpace',
            },
        ],
        tool: EditorTool.Insert,
    },
];

export function EditorToolbar({
    canSave,
    isLocked,
    isPdfOpen,
    onCommand,
    onHistory,
    onPdfChange,
    onRedo,
    onSave,
    onSearch,
    onUndo,
    save,
}: EditorToolbarProps) {
    const isApple = useIsApplePlatform();
    const t = useTranslations('editor');
    const icons = SIDED_ICONS[useDirection()];
    const isSaving = save === SaveState.Saving;
    return (
        <div
            aria-label={t('toolbar.label')}
            className="@container h-12 shrink-0 border-b bg-background"
            role="toolbar"
        >
            <div className="flex h-full items-center gap-1 px-2 @min-[22rem]:gap-2 @md:px-3">
                {COMMAND_GROUPS.map(({ className, commands, tool }) => (
                    <ButtonGroup
                        className={className}
                        data-tool={tool}
                        key={tool}
                    >
                        {commands.map(({ command, icon, label, shortcut }) => (
                            <ControlButton
                                disabled={isLocked}
                                icon={icon}
                                key={command}
                                label={t(label)}
                                onClick={() => {
                                    onCommand(command);
                                }}
                                shortcut={shortcut}
                            />
                        ))}
                    </ButtonGroup>
                ))}
                <ButtonGroup>
                    <ControlButton
                        disabled={isLocked}
                        icon={icons.undo}
                        label={t('toolbar.undo')}
                        onClick={onUndo}
                        shortcut="Control+Z"
                    />
                    <ControlButton
                        disabled={isLocked}
                        icon={icons.redo}
                        label={t('toolbar.redo')}
                        onClick={onRedo}
                        shortcut="Control+Shift+Z"
                    />
                </ButtonGroup>
                <ToolbarMenu
                    blocks={({ isHidden, runAfterClose }) =>
                        COMMAND_GROUPS.map(({ commands, tool }) => ({
                            content: commands.map(
                                ({ command, icon: Icon, keys, label }) => (
                                    <DropdownMenuItem
                                        disabled={isLocked}
                                        key={command}
                                        onSelect={() => {
                                            runAfterClose(() => {
                                                onCommand(command);
                                            });
                                        }}
                                    >
                                        <Icon />
                                        {t(label)}
                                        {keys ? <MenuKeys keys={keys} /> : null}
                                    </DropdownMenuItem>
                                ),
                            ),
                            isShown: isHidden(tool),
                            key: tool,
                        }))
                    }
                    className="@xl:hidden"
                    label={t('toolbar.more')}
                />
                <div className="ms-auto flex shrink-0 items-center gap-1 @min-[22rem]:gap-2">
                    <ControlButton
                        disabled={false}
                        icon={SearchIcon}
                        label={t('toolbar.search')}
                        onClick={onSearch}
                        shortcut="Control+F"
                    />
                    <ControlButton
                        disabled={false}
                        icon={HistoryIcon}
                        label={t('toolbar.history')}
                        onClick={onHistory}
                    />
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Toggle
                                aria-label={t('toolbar.pdf')}
                                className="w-7 px-0 aria-pressed:bg-accent aria-pressed:text-accent-foreground dark:aria-pressed:bg-accent"
                                onPressedChange={onPdfChange}
                                pressed={isPdfOpen}
                                size="sm"
                                variant="outline"
                            >
                                <icons.panel className="size-4" />
                            </Toggle>
                        </TooltipTrigger>
                        <TooltipContent>{t('toolbar.pdf')}</TooltipContent>
                    </Tooltip>
                    <Button
                        aria-keyshortcuts="Control+S"
                        disabled={!canSave || isSaving}
                        onClick={onSave}
                        size="sm"
                    >
                        {isSaving ? <Spinner /> : <SaveIcon />}
                        {t('toolbar.save')}
                        <Kbd
                            className="hidden bg-primary-foreground/15 text-primary-foreground @2xl:inline-flex"
                            dir="ltr"
                        >
                            {keyLabel(MOD_KEY, isApple)}S
                        </Kbd>
                    </Button>
                </div>
            </div>
        </div>
    );
}
