'use client';

import {
    BoldIcon,
    ChevronDownIcon,
    HeadingIcon,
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

import { SaveState } from '~/components/editor/EditorSession';
import { SaveStatus } from '~/components/editor/SaveStatus';
import { ControlButton } from '~/components/toolbar/ControlButton';
import { MenuKeys } from '~/components/toolbar/MenuKeys';
import { ToolbarMenu } from '~/components/toolbar/ToolbarMenu';
import { useAfterClose } from '~/components/toolbar/useAfterClose';
import { Button } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { ShortcutKeys } from '~/components/ui/kbd';
import { Toggle } from '~/components/ui/toggle';
import { IconTooltip } from '~/components/ui/tooltip';
import { MarkdownCommand } from '~/lib/book/editing/markdownCommands';
import { MOD_KEY } from '~/lib/i18n/keyPress';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

enum EditorTool {
    Blocks = 'blocks',
    Emphasis = 'emphasis',
    HalfSpace = 'half-space',
    Headings = 'headings',
    Search = 'search',
}

export interface EditorToolbarProps {
    readonly canSave: boolean;
    readonly hasFormatting: boolean;
    readonly isDirty: boolean;
    readonly isLocked: boolean;
    readonly isPdfOpen: boolean | null;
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

const GROUP_CLASS = {
    [EditorTool.Blocks]:
        'hidden @4xl:flex pointer-coarse:hidden pointer-coarse:@6xl:flex',
    [EditorTool.Emphasis]:
        'hidden @md:flex pointer-coarse:hidden pointer-coarse:@lg:flex',
} as const;

const WORD_BUTTON_CLASS =
    'hidden @3xl:inline-flex pointer-coarse:hidden pointer-coarse:@4xl:inline-flex';
const FIND_CLASS =
    'hidden @xl:inline-flex pointer-coarse:hidden pointer-coarse:@2xl:inline-flex';

const HEADING_LOOK = {
    [MarkdownCommand.Heading2]: 'text-base font-semibold',
    [MarkdownCommand.Heading3]: 'font-semibold',
} as const;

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

const COMMAND_GROUPS = {
    [EditorTool.Blocks]: [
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
        {
            command: MarkdownCommand.Table,
            icon: TableIcon,
            label: 'toolbar.table',
        },
    ],
    [EditorTool.Emphasis]: [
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
    [EditorTool.HalfSpace]: [
        {
            command: MarkdownCommand.HalfSpace,
            icon: SpaceIcon,
            label: 'toolbar.halfSpace',
        },
    ],
    [EditorTool.Headings]: [
        {
            command: MarkdownCommand.Heading2,
            icon: HeadingIcon,
            label: 'toolbar.heading',
        },
        {
            command: MarkdownCommand.Heading3,
            icon: HeadingIcon,
            label: 'toolbar.subheading',
        },
    ],
} as const satisfies Partial<Record<EditorTool, readonly CommandButton[]>>;

const MENU_ORDER = [
    EditorTool.Headings,
    EditorTool.Emphasis,
    EditorTool.HalfSpace,
    EditorTool.Blocks,
] as const;

export function EditorToolbar({
    canSave,
    hasFormatting,
    isDirty,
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
    const t = useTranslations('editor');
    const icons = SIDED_ICONS[useDirection()];
    const isSaving = save === SaveState.Saving;
    const groupOf = (tool: EditorTool.Blocks | EditorTool.Emphasis) => (
        <ButtonGroup className={GROUP_CLASS[tool]} data-tool={tool}>
            {COMMAND_GROUPS[tool].map(
                ({ command, icon, label, ...keys }: CommandButton) => (
                    <ControlButton
                        disabled={isLocked}
                        icon={icon}
                        key={command}
                        label={t(label)}
                        onClick={() => {
                            onCommand(command);
                        }}
                        shortcut={keys.shortcut}
                    />
                ),
            )}
        </ButtonGroup>
    );
    return (
        <div
            aria-label={t('toolbar.label')}
            className="@container flex h-12 shrink-0 border-b bg-background"
            role="toolbar"
        >
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden ps-1 @min-[22rem]:gap-2 @min-[22rem]:ps-2 @md:ps-3">
                {hasFormatting ? (
                    <>
                        <HeadingMenu
                            isLocked={isLocked}
                            onCommand={onCommand}
                        />
                        {groupOf(EditorTool.Emphasis)}
                        <IconTooltip
                            description={t('toolbar.halfSpaceHint')}
                            label={t('toolbar.halfSpace')}
                        >
                            <Button
                                className={WORD_BUTTON_CLASS}
                                data-tool={EditorTool.HalfSpace}
                                disabled={isLocked}
                                onClick={() => {
                                    onCommand(MarkdownCommand.HalfSpace);
                                }}
                                size="sm"
                                variant="outline"
                            >
                                {t('toolbar.halfSpace')}
                            </Button>
                        </IconTooltip>
                        {groupOf(EditorTool.Blocks)}
                    </>
                ) : null}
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
                    blocks={({ isHidden, openAfterClose, runAfterClose }) => [
                        ...MENU_ORDER.map((tool) => ({
                            content: COMMAND_GROUPS[tool].map(
                                ({
                                    command,
                                    icon: Icon,
                                    label,
                                    ...rest
                                }: CommandButton) => (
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
                                        {rest.keys ? (
                                            <MenuKeys keys={rest.keys} />
                                        ) : null}
                                    </DropdownMenuItem>
                                ),
                            ),
                            isShown: hasFormatting && isHidden(tool),
                            key: tool,
                        })),
                        {
                            content: (
                                <>
                                    <DropdownMenuItem
                                        onSelect={() => {
                                            runAfterClose(onSearch);
                                        }}
                                    >
                                        <SearchIcon />
                                        {t('toolbar.search')}
                                        <MenuKeys keys={[MOD_KEY, 'F']} />
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onSelect={() => {
                                            openAfterClose(onHistory);
                                        }}
                                    >
                                        <HistoryIcon />
                                        {t('toolbar.history')}
                                    </DropdownMenuItem>
                                </>
                            ),
                            isShown: isHidden(EditorTool.Search),
                            key: EditorTool.Search,
                        },
                    ]}
                    className={
                        hasFormatting
                            ? '@4xl:hidden pointer-coarse:inline-flex pointer-coarse:@6xl:hidden'
                            : '@xl:hidden pointer-coarse:inline-flex pointer-coarse:@2xl:hidden'
                    }
                    label={t('toolbar.more')}
                />
            </div>
            <div className="flex shrink-0 items-center gap-1 ps-1 pe-2 @min-[22rem]:gap-2 @md:ps-2 @md:pe-3">
                <ControlButton
                    className={FIND_CLASS}
                    disabled={false}
                    icon={SearchIcon}
                    label={t('toolbar.search')}
                    onClick={onSearch}
                    shortcut="Control+F"
                    tool={EditorTool.Search}
                />
                <ControlButton
                    className={FIND_CLASS}
                    disabled={false}
                    icon={HistoryIcon}
                    label={t('toolbar.history')}
                    onClick={({ currentTarget }) => {
                        currentTarget.focus({ focusVisible: false });
                        onHistory();
                    }}
                />
                {isPdfOpen === null ? null : (
                    <IconTooltip label={t('toolbar.pdf')}>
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
                    </IconTooltip>
                )}
                <SaveStatus isDirty={isDirty} save={save} />
                <Button
                    aria-keyshortcuts="Control+S"
                    disabled={!canSave || isSaving}
                    onClick={onSave}
                    size="sm"
                    variant={canSave ? 'default' : 'outline'}
                >
                    <SaveIcon className="hidden @sm:block" />
                    {t('toolbar.save')}
                    <ShortcutKeys
                        className="hidden @4xl:inline-flex"
                        keys={[MOD_KEY, 'S']}
                    />
                </Button>
            </div>
        </div>
    );
}

function HeadingMenu({
    isLocked,
    onCommand,
}: Pick<EditorToolbarProps, 'isLocked' | 'onCommand'>) {
    const t = useTranslations('editor');
    const { onCloseAutoFocus, run: runAfterClose } = useAfterClose();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    className={WORD_BUTTON_CLASS}
                    data-tool={EditorTool.Headings}
                    disabled={isLocked}
                    size="sm"
                    variant="outline"
                >
                    {t('toolbar.headings')}
                    <ChevronDownIcon className="text-muted-foreground" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                onCloseAutoFocus={onCloseAutoFocus}
            >
                {COMMAND_GROUPS[EditorTool.Headings].map(
                    ({ command, label }) => (
                        <DropdownMenuItem
                            className={HEADING_LOOK[command]}
                            key={command}
                            onSelect={() => {
                                runAfterClose(() => {
                                    onCommand(command);
                                });
                            }}
                        >
                            {t(label)}
                        </DropdownMenuItem>
                    ),
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
