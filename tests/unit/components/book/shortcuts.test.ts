import { describe, expect, it } from 'vitest';

import {
    commandFor,
    isApplePlatform,
    keyLabel,
    MOD_KEY,
    SHORTCUT_GROUPS,
    ViewerCommand,
} from '~/components/book/viewer/shortcuts';

function key(
    value: string,
    modifiers: Partial<{
        altKey: boolean;
        ctrlKey: boolean;
        metaKey: boolean;
        shiftKey: boolean;
    }> = {},
) {
    return {
        altKey: false,
        ctrlKey: false,
        key: value,
        metaKey: false,
        shiftKey: false,
        ...modifiers,
    };
}

describe('commandFor', () => {
    it('turns pages in right-to-left order', () => {
        expect(commandFor(key('ArrowLeft'))).toBe(ViewerCommand.NextPage);
        expect(commandFor(key('ArrowRight'))).toBe(ViewerCommand.PreviousPage);
    });

    it('jumps chapters with Shift and the arrows', () => {
        expect(commandFor(key('ArrowLeft', { shiftKey: true }))).toBe(
            ViewerCommand.NextChapter,
        );
        expect(commandFor(key('ArrowRight', { shiftKey: true }))).toBe(
            ViewerCommand.PreviousChapter,
        );
    });

    it('goes to the first and last page', () => {
        expect(commandFor(key('Home'))).toBe(ViewerCommand.FirstPage);
        expect(commandFor(key('End'))).toBe(ViewerCommand.LastPage);
    });

    it('zooms with Command or Control and plus, minus or zero', () => {
        expect(commandFor(key('=', { metaKey: true }))).toBe(
            ViewerCommand.ZoomIn,
        );
        expect(commandFor(key('+', { ctrlKey: true }))).toBe(
            ViewerCommand.ZoomIn,
        );
        expect(commandFor(key('-', { metaKey: true }))).toBe(
            ViewerCommand.ZoomOut,
        );
        expect(commandFor(key('0', { ctrlKey: true }))).toBe(
            ViewerCommand.ZoomReset,
        );
    });

    it('toggles fullscreen, thumbnails and the shortcut list', () => {
        expect(commandFor(key('f'))).toBe(ViewerCommand.ToggleFullscreen);
        expect(commandFor(key('F', { shiftKey: true }))).toBe(
            ViewerCommand.ToggleFullscreen,
        );
        expect(commandFor(key('t'))).toBe(ViewerCommand.ToggleThumbnails);
        expect(commandFor(key('?', { shiftKey: true }))).toBe(
            ViewerCommand.ShowShortcuts,
        );
    });

    it('ignores keys it does not own', () => {
        expect(commandFor(key('k', { metaKey: true }))).toBeNull();
        expect(commandFor(key('ArrowDown'))).toBeNull();
        expect(commandFor(key('f', { metaKey: true }))).toBeNull();
        expect(commandFor(key('ArrowLeft', { altKey: true }))).toBeNull();
        expect(commandFor(key('0'))).toBeNull();
    });
});

function byName(a: string, b: string): number {
    return a.localeCompare(b);
}

describe('SHORTCUT_GROUPS', () => {
    it('documents every command the viewer handles', () => {
        const documented = new Set(
            SHORTCUT_GROUPS.flatMap((group) =>
                group.shortcuts.flatMap((shortcut) => shortcut.command ?? []),
            ),
        );

        expect([...documented].toSorted(byName)).toEqual(
            Object.values(ViewerCommand).toSorted(byName),
        );
    });
});

describe('keyLabel', () => {
    it('shows the platform modifier and leaves other keys alone', () => {
        expect(keyLabel(MOD_KEY, true)).toBe('⌘');
        expect(keyLabel(MOD_KEY, false)).toBe('Ctrl');
        expect(keyLabel('Shift', true)).toBe('Shift');
    });
});

describe('isApplePlatform', () => {
    it.each([
        ['MacIntel', true],
        ['iPhone', true],
        ['iPad', true],
        ['Win32', false],
        ['Linux x86_64', false],
        ['', false],
    ])('reads %j as Apple: %s', (platform, isApple) => {
        expect(isApplePlatform(platform)).toBe(isApple);
    });
});
