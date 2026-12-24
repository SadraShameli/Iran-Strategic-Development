import { EntryKind } from '~/lib/book/snapshot';

export interface NamedEntry {
    readonly kind: EntryKind.Chapter | EntryKind.Note;
    readonly part: null | string;
    readonly taken: readonly string[];
    readonly title: string;
}

const LONGEST_SLUG = 60;
const FALLBACK_SLUG = 'untitled';
const MARKDOWN_EXTENSION = '.md';
const NOTES_DIRECTORY = 'notes';
const STANDALONE_DIRECTORY = 'chapters';
const MARKS = /[\u{64B}-\u{65F}\u{670}\u{640}]/gu;
const SEPARATORS = /[\s\u{200C}_-]+/gu;
const UNWANTED = /[^\p{L}\p{N}-]/gu;
const REPEATED_DASHES = /-{2,}/gu;
const EDGE_DASHES = /^-+|-+$/gu;
const LEADING_CHARACTERS = new RegExp(`^.{0,${LONGEST_SLUG}}`, 'su');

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
    const slug = title
        .normalize('NFC')
        .replaceAll(MARKS, '')
        .toLowerCase()
        .replaceAll(SEPARATORS, '-')
        .replaceAll(UNWANTED, '')
        .replaceAll(REPEATED_DASHES, '-')
        .replaceAll(EDGE_DASHES, '');
    if (slug === '') return FALLBACK_SLUG;
    const cut = LEADING_CHARACTERS.exec(slug)?.[0] ?? slug;
    if (cut === slug) return slug;
    const lastDash = cut.lastIndexOf('-');
    return lastDash > 0 ? cut.slice(0, lastDash) : cut;
}
