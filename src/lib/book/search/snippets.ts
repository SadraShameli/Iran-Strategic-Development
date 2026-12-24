export interface SnippetSegment {
    readonly match: boolean;
    readonly text: string;
}

export interface SnippetWindow {
    readonly contextBefore?: number;
    readonly length?: number;
}

export interface TextRange {
    readonly end: number;
    readonly start: number;
}

const CONTEXT_BEFORE = 60;
const SNIPPET_LENGTH = 200;
const ELLIPSIS = '…';
const WORD_CHARACTER = /[\p{L}\p{M}\p{N}]/u;
const WHITESPACE = /\s/u;
const WHITESPACE_RUN = /\s+/gu;

export function matchRanges(expression: RegExp, text: string): TextRange[] {
    return Array.from(text.matchAll(expression), (match) => ({
        end: match.index + match[0].length,
        start: match.index,
    }));
}

export function mergeRanges(ranges: readonly TextRange[]): TextRange[] {
    const merged: TextRange[] = [];
    const ordered = ranges.toSorted(
        (first, second) => first.start - second.start,
    );
    for (const range of ordered) {
        const last = merged.at(-1);
        if (last !== undefined && range.start <= last.end) {
            merged[merged.length - 1] = {
                end: Math.max(last.end, range.end),
                start: last.start,
            };
        } else {
            merged.push(range);
        }
    }
    return merged;
}

export function snippetSegments(
    text: string,
    ranges: readonly TextRange[],
    window: SnippetWindow = {},
): SnippetSegment[] {
    const words = mergeRanges(ranges.map((range) => widenToWords(text, range)));
    const [first] = words;
    if (first === undefined) return oneLine([{ match: false, text }]);
    const shown = snippetWindow(text, first, window);
    let end = shown.end;
    const segments: SnippetSegment[] = [];
    let cursor = shown.start;
    for (const word of words) {
        if (word.start >= end) break;
        if (word.start > cursor) {
            segments.push({
                match: false,
                text: text.slice(cursor, word.start),
            });
        }
        segments.push({ match: true, text: text.slice(word.start, word.end) });
        cursor = word.end;
        end = Math.max(end, word.end);
    }
    if (cursor < end)
        segments.push({ match: false, text: text.slice(cursor, end) });
    return oneLine([
        ...(shown.start > 0 ? [{ match: false, text: ELLIPSIS }] : []),
        ...segments,
        ...(end < text.length ? [{ match: false, text: ELLIPSIS }] : []),
    ]);
}

export function snippetWindow(
    text: string,
    first: TextRange,
    {
        contextBefore = CONTEXT_BEFORE,
        length = SNIPPET_LENGTH,
    }: SnippetWindow = {},
): TextRange {
    const start = windowStart(text, first.start, contextBefore);
    return { end: windowEnd(text, start, first.end, length), start };
}

export function widenToWords(
    text: string,
    { end, start }: TextRange,
): TextRange {
    let first = start;
    while (first > 0 && isWordCharacter(text, first - 1)) first -= 1;
    let last = Math.min(end, text.length);
    while (last < text.length && isWordCharacter(text, last)) last += 1;
    return { end: last, start: first };
}

function isWordCharacter(text: string, index: number): boolean {
    return WORD_CHARACTER.test(text.charAt(index));
}

function oneLine(segments: readonly SnippetSegment[]): SnippetSegment[] {
    const joined: SnippetSegment[] = [];
    for (const segment of segments) {
        const last = joined.at(-1);
        if (last === undefined || last.match || segment.match) {
            joined.push(segment);
        } else {
            joined[joined.length - 1] = {
                match: false,
                text: last.text + segment.text,
            };
        }
    }
    return joined.map((segment) => ({
        ...segment,
        text: segment.text.replaceAll(WHITESPACE_RUN, ' '),
    }));
}

function windowEnd(
    text: string,
    start: number,
    matchEnd: number,
    length: number,
): number {
    const latest = Math.max(start + length, matchEnd);
    if (latest >= text.length) return text.length;
    for (let index = latest; index > matchEnd; index -= 1) {
        if (WHITESPACE.test(text.charAt(index))) return index;
    }
    const next = text.slice(latest).search(WHITESPACE);
    return next === -1 ? text.length : latest + next;
}

function windowStart(
    text: string,
    matchStart: number,
    contextBefore: number,
): number {
    const earliest = matchStart - contextBefore;
    if (earliest <= 0) return 0;
    if (WHITESPACE.test(text.charAt(earliest - 1))) return earliest;
    const space = text.slice(earliest, matchStart).search(WHITESPACE);
    return space === -1 ? matchStart : earliest + space + 1;
}
