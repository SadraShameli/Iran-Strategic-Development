import { foldArabicLetters, toAsciiDigits } from '~/lib/book/persian';
import { EntryKind } from '~/lib/book/snapshot';

export interface NamedEntry {
    readonly kind: EntryKind.Chapter | EntryKind.Note;
    readonly part: null | string;
    readonly taken: readonly string[];
    readonly title: string;
}

const LONGEST_SLUG = 40;
const FALLBACK_SLUG = 'untitled';
const MARKDOWN_EXTENSION = '.md';
const NOTES_DIRECTORY = 'notes';
const STANDALONE_DIRECTORY = 'chapters';
const MARKS = /[\p{M}\u{640}]/gu;
const SEPARATORS = /[\s\u{200C}_-]+/u;
const UNWANTED = /[^\da-z]/gu;
const AND = 'و';
const FINAL_HEH = /(?<=.)ه$/u;
const LONG_ALEF = /آ/gu;
const INITIAL_I = /^ای/u;
const INITIAL_U = /^او/u;
const CONSONANT_VAV = /^و|(?<=[aاوی])و/gu;
const CONSONANT_YEH = /^ی|(?<=[aا])ی/gu;

const LATIN_BY_LETTER: ReadonlyMap<string, string> = new Map([
    ['ا', 'a'],
    ['ب', 'b'],
    ['پ', 'p'],
    ['ت', 't'],
    ['ث', 's'],
    ['ج', 'j'],
    ['چ', 'ch'],
    ['ح', 'h'],
    ['خ', 'kh'],
    ['د', 'd'],
    ['ذ', 'z'],
    ['ر', 'r'],
    ['ز', 'z'],
    ['ژ', 'zh'],
    ['س', 's'],
    ['ش', 'sh'],
    ['ص', 's'],
    ['ض', 'z'],
    ['ط', 't'],
    ['ظ', 'z'],
    ['غ', 'gh'],
    ['ف', 'f'],
    ['ق', 'gh'],
    ['ک', 'k'],
    ['گ', 'g'],
    ['ل', 'l'],
    ['م', 'm'],
    ['ن', 'n'],
    ['ه', 'h'],
    ['و', 'u'],
    ['ی', 'i'],
]);

export function fileForEntry(entry: NamedEntry): string {
    const directory =
        entry.kind === EntryKind.Note
            ? NOTES_DIRECTORY
            : entry.part === null
              ? STANDALONE_DIRECTORY
              : slugOf(entry.part);
    const base = `${directory}/${slugOf(entry.title)}`;
    const taken = new Set(entry.taken);
    let candidate = `${base}${MARKDOWN_EXTENSION}`;
    for (let copy = 2; taken.has(candidate); copy += 1) {
        candidate = `${base}-${copy}${MARKDOWN_EXTENSION}`;
    }
    return candidate;
}

export function slugOf(title: string): string {
    const words = toAsciiDigits(
        foldArabicLetters(
            title.normalize('NFC').replaceAll(LONG_ALEF, 'a').normalize('NFKD'),
        ),
    )
        .replaceAll(MARKS, '')
        .toLowerCase()
        .split(SEPARATORS)
        .map((word) => latinWord(word))
        .filter((word) => word !== '');
    const [first = FALLBACK_SLUG, ...rest] = words;
    let slug = first.slice(0, LONGEST_SLUG);
    for (const word of rest) {
        const longer = `${slug}-${word}`;
        if (longer.length > LONGEST_SLUG) break;
        slug = longer;
    }
    return slug;
}

function latinWord(word: string): string {
    const letters = word.replaceAll(/[^\p{L}\p{N}]/gu, '');
    if (letters === AND) return 'va';
    const spelled = letters
        .replace(FINAL_HEH, 'eh')
        .replace(INITIAL_I, 'i')
        .replace(INITIAL_U, 'u')
        .replaceAll(CONSONANT_VAV, 'v')
        .replaceAll(CONSONANT_YEH, 'y');
    return Array.from(
        spelled,
        (letter) => LATIN_BY_LETTER.get(letter) ?? letter,
    )
        .join('')
        .replaceAll(UNWANTED, '');
}
