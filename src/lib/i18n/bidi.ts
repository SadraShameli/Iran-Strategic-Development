const ISOLATE_BY_CONTENT = '\u{2068}';
const ISOLATE_LEFT_TO_RIGHT = '\u{2066}';
const ISOLATE_RIGHT_TO_LEFT = '\u{2067}';
const END_ISOLATE = '\u{2069}';
const RIGHT_TO_LEFT_MARK = '\u{200F}';
export const DIRECTION_MARKS = /[\u{200E}\u{200F}\u{2066}-\u{2069}]/gu;

export function isolated(text: string): string {
    return `${ISOLATE_BY_CONTENT}${text}${END_ISOLATE}`;
}

export function leftToRight(text: string): string {
    return `${ISOLATE_LEFT_TO_RIGHT}${text}${END_ISOLATE}`;
}

export function signOnTheLeft(digits: string, sign: string): string {
    return `${ISOLATE_RIGHT_TO_LEFT}${digits}${RIGHT_TO_LEFT_MARK}${sign}${END_ISOLATE}`;
}

export function withoutDirectionMarks(text: string): string {
    return text.replaceAll(DIRECTION_MARKS, '');
}
