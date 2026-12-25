import { describe, expect, it } from 'vitest';

import {
    isApplePlatform,
    keyLabel,
    keysOfShortcut,
    MOD_KEY,
} from '~/lib/i18n/keyPress';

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

describe('keysOfShortcut', () => {
    it.each([
        ['Control+S', [MOD_KEY, 'S']],
        ['Control+Shift+Z', [MOD_KEY, 'Shift', 'Z']],
        ['Shift+ArrowLeft', ['Shift', '←']],
        ['Control+-', [MOD_KEY, '−']],
        ['Control+=', [MOD_KEY, '+']],
        ['?', ['?']],
    ])('reads the keys of %s', (shortcut, keys) => {
        expect(keysOfShortcut(shortcut)).toEqual(keys);
    });
});
