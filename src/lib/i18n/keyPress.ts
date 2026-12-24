export interface KeyPress {
    readonly altKey: boolean;
    readonly code?: string;
    readonly ctrlKey: boolean;
    readonly key: string;
    readonly metaKey: boolean;
    readonly shiftKey: boolean;
}

const LATIN = /^[\p{ASCII}\p{Script=Latin}]+$/u;
const LETTER_OR_DIGIT_CODE = /^(?:Key|Digit|Numpad)([A-Z\d])$/u;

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

export function latinKey({
    code = '',
    key,
}: Pick<KeyPress, 'code' | 'key'>): string {
    const latin = LATIN.test(key)
        ? key
        : (LETTER_OR_DIGIT_CODE.exec(code)?.[1] ?? key);
    return latin.length === 1 ? latin.toLowerCase() : latin;
}
