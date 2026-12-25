import type { FindingDetail } from '~/lib/book/checks/Check';
import type { TextSelection } from '~/lib/book/editing/markdownCommands';

import { BookCheckCode } from '~/lib/book/checks/bookCheckCodes';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';

export interface LineProblem {
    readonly code: string;
    readonly detail?: FindingDetail;
}

const NAMED_VALUES = ['reference', 'target', 'file', 'field'] as const;
const PATTERN_BY_CODE: ReadonlyMap<string, RegExp> = new Map([
    [
        BookCheckCode.ArabicLetters,
        /[\p{L}\p{M}\u{200C}]*[كي][\p{L}\p{M}\u{200C}]*/gu,
    ],
    [
        BookCheckCode.Emoji,
        /\p{Emoji_Presentation}|\p{Extended_Pictographic}\u{FE0F}/gu,
    ],
    [BookCheckCode.RawHtml, /<\/?[a-z][\da-z-]*(?:\s[^>]*)?\/?>/giu],
]);

export function problemSpans(
    { code, detail }: LineProblem,
    line: string,
): TextSelection[] {
    const pattern = PATTERN_BY_CODE.get(code);
    if (pattern) {
        return matchesOf(pattern, line);
    }
    for (const name of NAMED_VALUES) {
        const words = detail?.values[name];
        const found = typeof words === 'string' ? spansOf(words, line) : [];
        if (found.length > 0) return found;
    }
    return [];
}

function matchesOf(pattern: RegExp, line: string): TextSelection[] {
    return [...line.matchAll(pattern)].map(({ 0: found, index }) => ({
        from: index,
        to: index + found.length,
    }));
}

function spansOf(words: string, line: string): TextSelection[] {
    const pattern = PersianPattern.compile(words, MatchMode.WholeWord);
    return pattern === null ? [] : matchesOf(pattern.toRegExp(), line);
}
