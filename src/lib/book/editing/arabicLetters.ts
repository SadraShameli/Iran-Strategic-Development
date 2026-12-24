import type { TextEdit } from '~/lib/book/editing/markdownCommands';

const ARABIC_LETTERS = /[يك]/gu;
const PERSIAN_LETTER: Readonly<Record<string, string>> = { ك: 'ک', ي: 'ی' };

export function arabicLetterEdits(text: string): TextEdit[] {
    return [...text.matchAll(ARABIC_LETTERS)].map((match) => ({
        from: match.index,
        insert: PERSIAN_LETTER[match[0]] ?? match[0],
        to: match.index + match[0].length,
    }));
}

export function hasArabicLetters(text: string): boolean {
    return /[يك]/u.test(text);
}
