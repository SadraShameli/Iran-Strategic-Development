export interface KeyPress {
    readonly altKey: boolean;
    readonly code?: string;
    readonly ctrlKey: boolean;
    readonly key: string;
    readonly metaKey: boolean;
    readonly shiftKey: boolean;
}

export const MOD_KEY = 'Mod';

const SHOWN_KEYS: ReadonlyMap<string, string> = new Map([
    ['-', '−'],
    ['=', '+'],
    ['ArrowLeft', '←'],
    ['ArrowRight', '→'],
    ['Control', MOD_KEY],
    ['Escape', 'Esc'],
]);

const APPLE_PLATFORM = /mac|iphone|ipad|ipod/iu;
const LATIN = /^[\p{ASCII}\p{Script=Latin}]+$/u;
const LETTER_OR_DIGIT_CODE = /^(?:Key|Digit|Numpad)([A-Z\d])$/u;

export function isApplePlatform(platform: string): boolean {
    return APPLE_PLATFORM.test(platform);
}

export function isModShortcut(
    press: KeyPress & { readonly defaultPrevented: boolean },
    letter: string,
): boolean {
    return (
        !press.defaultPrevented &&
        !press.altKey &&
        !press.shiftKey &&
        (press.metaKey || press.ctrlKey) &&
        latinKey(press) === letter
    );
}

export function keyLabel(key: string, isApple: boolean): string {
    if (key !== MOD_KEY) return key;
    return isApple ? '⌘' : 'Ctrl';
}

export function keysOfShortcut(shortcut: string): readonly string[] {
    return shortcut.split(/\+(?=.)/u).map((key) => SHOWN_KEYS.get(key) ?? key);
}

export function latinKey({
    code = '',
    key,
}: Pick<KeyPress, 'code' | 'key'>): string {
    const latin = LATIN.test(key)
        ? key
        : (LETTER_OR_DIGIT_CODE.exec(code)?.[1] ?? key);
    return latin.length === 1 ? latin.toLowerCase() : latin;
}
