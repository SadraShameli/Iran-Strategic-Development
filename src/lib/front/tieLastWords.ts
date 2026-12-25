import { NO_BREAK_SPACE } from '~/lib/book/characters';

const LAST_GAP = / (?=\S+$)/u;

export function tieLastWords(text: string): string {
    return text.replace(LAST_GAP, () => NO_BREAK_SPACE);
}
