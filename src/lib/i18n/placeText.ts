import {
    CONTENT_DIRECTORY,
    contentPathOf,
    MANIFEST_FILE,
} from '~/lib/book/editing/contentPath';
import { entryOfFile } from '~/lib/book/editing/editTargets';
import { entryTitle } from '~/lib/book/labels';
import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';
import { leftToRight } from '~/lib/i18n/bidi';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

export type PlacedBook = Pick<
    BookSnapshot,
    'blocks' | 'chapters' | 'entries' | 'notes' | 'parts'
>;

export interface PlaceInBook {
    readonly column?: number | undefined;
    readonly file: string;
    readonly line?: number | undefined;
}

export interface PlaceLanguage {
    readonly format: LocaleFormat;
    readonly t: Translator<'checks'>;
}

const EXTENSION = /\.md$/u;

export function placeName(
    file: string,
    book: PlacedBook,
    { t }: PlaceLanguage,
): string {
    if (file === MANIFEST_FILE) return t('names.manifest');
    const found = entryOfFile(book, file);
    if (found === null) {
        return t('place.text', {
            name: file
                .replace(`${CONTENT_DIRECTORY}/`, '')
                .replace(EXTENSION, ''),
        });
    }
    return found.kind === EntryKind.Note
        ? t('place.note', { title: entryTitle(found.entry) })
        : found.entry.label;
}

export function placeOrder(file: string, book: PlacedBook): number {
    if (file === MANIFEST_FILE) return -1;
    const found = entryOfFile(book, file);
    const index = book.entries.findIndex(
        ({ kind, number }) => kind === found?.kind && number === found.number,
    );
    return index === -1 ? book.entries.length : index;
}

export function placeText(
    { column, file, line }: PlaceInBook,
    book: PlacedBook,
    language: PlaceLanguage,
): string {
    if (contentPathOf(file) === null) {
        return leftToRight(
            [file, line, line === undefined ? undefined : column]
                .filter((part) => part !== undefined)
                .join(':'),
        );
    }
    const place = placeName(file, book, language);
    return line === undefined
        ? place
        : language.t('place.line', {
              line: language.format.number(line),
              place,
          });
}
