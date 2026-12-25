import type {
    TextEdit,
    TextSelection,
} from '~/lib/book/editing/markdownCommands';

export interface Swallowed {
    readonly after: string;
    readonly before: string;
}

interface ComposedEdit {
    readonly change: TextEdit;
    readonly composed: TextSelection;
    readonly words: string;
}

type SliceText = (from: number, to: number) => string;

const ONLY_SIGNS = /^[\p{M}\u{A0}\u{200C}-\u{200F}]*$/u;
const JOINS_LETTER_BEFORE = /^[\p{M}\u{200C}\u{200D}]/u;
const STARTS_WITH_SIGN = /^[\p{M}\u{A0}\u{200C}-\u{200F}]/u;
const LETTER_WITH_SIGNS = /^[^\p{M}\u{200C}\u{200D}][\p{M}\u{200C}\u{200D}]*$/u;

export function hasSignFirst(text: string): boolean {
    return STARTS_WITH_SIGN.test(text);
}

export function isPutAfterSigns(
    { change, composed, words }: ComposedEdit,
    slice: SliceText,
): boolean {
    return (
        composed.from === composed.to &&
        change.from === change.to &&
        change.from > composed.from &&
        change.insert === words &&
        ONLY_SIGNS.test(slice(composed.from, change.from))
    );
}

export function swallowedBy(
    { change, composed, words }: ComposedEdit,
    slice: SliceText,
): null | Swallowed {
    const from = Math.min(change.from, composed.from);
    const to = Math.max(change.to, composed.to);
    const before = slice(from, composed.from);
    const after = slice(composed.to, to);
    const result =
        slice(from, change.from) + change.insert + slice(change.to, to);
    const lost = before.length + words.length + after.length - result.length;
    for (let left = Math.max(0, lost - after.length); left <= lost; left += 1) {
        const kept = before.length - left;
        if (kept < 0) return null;
        const right = lost - left;
        const swallowed = {
            after: after.slice(0, right),
            before: before.slice(kept),
        };
        if (
            canBeSwallowed(swallowed, words) &&
            result === before.slice(0, kept) + words + after.slice(right)
        ) {
            return swallowed;
        }
    }
    return null;
}

function canBeSwallowed({ after, before }: Swallowed, words: string): boolean {
    return (
        ONLY_SIGNS.test(after) &&
        (ONLY_SIGNS.test(before) ||
            (JOINS_LETTER_BEFORE.test(words) && LETTER_WITH_SIGNS.test(before)))
    );
}
