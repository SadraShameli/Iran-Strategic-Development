import { Locale } from '~/lib/i18n/Locale';

const FIRST_WORD = /^\/(?<word>[^/?#]+)/u;

export const DUTCH_WORDS: ReadonlyMap<string, string> = new Map([
    ['book', 'boek'],
    ['dashboard', 'overzicht'],
    ['edit', 'bewerken'],
    ['login', 'inloggen'],
    ['missing', 'niet-gevonden'],
    ['research', 'onderzoek'],
    ['search', 'zoeken'],
]);

const SHARED_WORDS: ReadonlyMap<string, string> = new Map(
    [...DUTCH_WORDS].map(([shared, dutch]) => [dutch, shared]),
);

export function inOwnWords(path: string, locale: Locale): string {
    return locale === Locale.Dutch ? withFirstWord(path, DUTCH_WORDS) : path;
}

export function inSharedWords(path: string, locale: Locale): string {
    return locale === Locale.Dutch ? withFirstWord(path, SHARED_WORDS) : path;
}

export function isInOwnWords(path: string, locale: Locale): boolean {
    const word = FIRST_WORD.exec(path)?.groups?.word ?? '';
    return locale !== Locale.Dutch || !DUTCH_WORDS.has(word);
}

function withFirstWord(
    path: string,
    words: ReadonlyMap<string, string>,
): string {
    return path.replace(
        FIRST_WORD,
        (_, word: string) => `/${words.get(word) ?? word}`,
    );
}
