const ISOLATE_BY_CONTENT = '\u{2068}';
const ISOLATE_LEFT_TO_RIGHT = '\u{2066}';
const END_ISOLATE = '\u{2069}';

export function isolated(text: string): string {
    return `${ISOLATE_BY_CONTENT}${text}${END_ISOLATE}`;
}

export function leftToRight(text: string): string {
    return `${ISOLATE_LEFT_TO_RIGHT}${text}${END_ISOLATE}`;
}
