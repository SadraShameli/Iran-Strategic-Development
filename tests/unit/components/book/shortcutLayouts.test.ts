import { describe, expect, it } from 'vitest';

import { commandFor, ViewerCommand } from '~/components/book/viewer/shortcuts';

const NO_MODIFIERS = {
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
};

describe('commandFor with other keyboard layouts', () => {
    it.each([
        ['ب', 'KeyF', {}, ViewerCommand.ToggleFullscreen],
        ['ف', 'KeyT', {}, ViewerCommand.ToggleThumbnails],
        ['؟', 'Slash', { shiftKey: true }, ViewerCommand.ShowShortcuts],
        ['۰', 'Digit0', { ctrlKey: true }, ViewerCommand.ZoomReset],
        ['۰', 'Numpad0', { ctrlKey: true }, ViewerCommand.ZoomReset],
    ])('reads %s on %s', (key, code, modifiers, command) => {
        expect(commandFor({ ...NO_MODIFIERS, ...modifiers, code, key })).toBe(
            command,
        );
    });

    it.each([
        ['u', 'KeyF'],
        ['é', 'KeyT'],
    ])('trusts the Latin letter %s over the place of its key', (key, code) => {
        expect(commandFor({ ...NO_MODIFIERS, code, key })).toBeNull();
    });
});
