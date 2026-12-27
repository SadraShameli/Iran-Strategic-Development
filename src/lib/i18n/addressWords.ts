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

export function inSharedWords(path: string): string {
    return withFirstWord(path, SHARED_WORDS);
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
