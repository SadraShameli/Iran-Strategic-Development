import { NO_BREAK_SPACE } from '~/lib/book/characters';

export function unbroken(text: string): string {
    return text.replaceAll(' ', () => NO_BREAK_SPACE);
}
