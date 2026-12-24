import type { MessageKey } from '~/lib/i18n/Translator';

import { type KeyPress, latinKey } from '~/lib/i18n/keyPress';

export enum ViewerCommand {
    FirstPage = 'first-page',
    LastPage = 'last-page',
    NextChapter = 'next-chapter',
    NextPage = 'next-page',
    PreviousChapter = 'previous-chapter',
    PreviousPage = 'previous-page',
    ShowShortcuts = 'show-shortcuts',
    ToggleFullscreen = 'toggle-fullscreen',
    ToggleThumbnails = 'toggle-thumbnails',
    ZoomIn = 'zoom-in',
    ZoomOut = 'zoom-out',
    ZoomReset = 'zoom-reset',
}

export const MOD_KEY = 'Mod';
export const PINCH_KEY = 'Pinch';

const APPLE_PLATFORM = /mac|iphone|ipad|ipod/iu;

export interface ShortcutGroup {
    readonly shortcuts: readonly ShortcutEntry[];
    readonly title: MessageKey<'book'>;
}

interface Binding {
    readonly command: ViewerCommand;
    readonly key: string;
    readonly mod?: boolean;
    readonly shift?: boolean;
}

interface ShortcutEntry {
    readonly command: null | ViewerCommand;
    readonly keys: readonly string[];
    readonly label: MessageKey<'book'>;
}

const BINDINGS: readonly Binding[] = [
    { command: ViewerCommand.NextPage, key: 'ArrowLeft', shift: false },
    { command: ViewerCommand.PreviousPage, key: 'ArrowRight', shift: false },
    { command: ViewerCommand.NextChapter, key: 'ArrowLeft', shift: true },
    { command: ViewerCommand.PreviousChapter, key: 'ArrowRight', shift: true },
    { command: ViewerCommand.FirstPage, key: 'Home' },
    { command: ViewerCommand.LastPage, key: 'End' },
    { command: ViewerCommand.ZoomIn, key: '=', mod: true },
    { command: ViewerCommand.ZoomIn, key: '+', mod: true },
    { command: ViewerCommand.ZoomOut, key: '-', mod: true },
    { command: ViewerCommand.ZoomReset, key: '0', mod: true },
    { command: ViewerCommand.ToggleFullscreen, key: 'f' },
    { command: ViewerCommand.ToggleThumbnails, key: 't' },
    { command: ViewerCommand.ShowShortcuts, key: '?' },
    { command: ViewerCommand.ShowShortcuts, key: '؟' },
];

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
    {
        shortcuts: [
            {
                command: ViewerCommand.NextPage,
                keys: ['←'],
                label: 'shortcuts.nextPage',
            },
            {
                command: ViewerCommand.PreviousPage,
                keys: ['→'],
                label: 'shortcuts.previousPage',
            },
            {
                command: ViewerCommand.NextChapter,
                keys: ['Shift', '←'],
                label: 'shortcuts.nextChapter',
            },
            {
                command: ViewerCommand.PreviousChapter,
                keys: ['Shift', '→'],
                label: 'shortcuts.previousChapter',
            },
            {
                command: ViewerCommand.FirstPage,
                keys: ['Home'],
                label: 'shortcuts.firstPage',
            },
            {
                command: ViewerCommand.LastPage,
                keys: ['End'],
                label: 'shortcuts.lastPage',
            },
        ],
        title: 'shortcuts.pages',
    },
    {
        shortcuts: [
            {
                command: ViewerCommand.ZoomIn,
                keys: [MOD_KEY, '+'],
                label: 'shortcuts.zoomIn',
            },
            {
                command: ViewerCommand.ZoomOut,
                keys: [MOD_KEY, '−'],
                label: 'shortcuts.zoomOut',
            },
            {
                command: ViewerCommand.ZoomReset,
                keys: [MOD_KEY, '0'],
                label: 'shortcuts.automaticZoom',
            },
            {
                command: null,
                keys: [PINCH_KEY],
                label: 'shortcuts.pinchZoom',
            },
        ],
        title: 'shortcuts.zoom',
    },
    {
        shortcuts: [
            {
                command: ViewerCommand.ToggleFullscreen,
                keys: ['F'],
                label: 'shortcuts.fullscreen',
            },
            {
                command: null,
                keys: ['Esc'],
                label: 'shortcuts.leaveFullscreen',
            },
            {
                command: ViewerCommand.ToggleThumbnails,
                keys: ['T'],
                label: 'shortcuts.thumbnails',
            },
        ],
        title: 'shortcuts.view',
    },
    {
        shortcuts: [
            { command: null, keys: [MOD_KEY, 'K'], label: 'shortcuts.search' },
            {
                command: ViewerCommand.ShowShortcuts,
                keys: ['?'],
                label: 'shortcuts.show',
            },
        ],
        title: 'shortcuts.general',
    },
];

export function commandFor(press: KeyPress): null | ViewerCommand {
    if (press.altKey) return null;
    const key = latinKey(press);
    const isMod = press.metaKey || press.ctrlKey;
    const binding = BINDINGS.find(
        (candidate) =>
            candidate.key === key &&
            (candidate.mod ?? false) === isMod &&
            (candidate.shift === undefined ||
                candidate.shift === press.shiftKey),
    );
    return binding?.command ?? null;
}

export function isApplePlatform(platform: string): boolean {
    return APPLE_PLATFORM.test(platform);
}

export function keyLabel(key: string, isApple: boolean): string {
    if (key !== MOD_KEY) return key;
    return isApple ? '⌘' : 'Ctrl';
}

export function shortcutKeys(command: ViewerCommand): readonly string[] {
    return (
        SHORTCUT_GROUPS.flatMap((group) => group.shortcuts).find(
            (shortcut) => shortcut.command === command,
        )?.keys ?? []
    );
}
