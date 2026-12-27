import { persianOrdinal } from '~/lib/book/labels';
import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';
import type { Translations } from '~/lib/book/translations';
import { Locale } from '~/lib/i18n/Locale';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

export interface BookLanguage {
    readonly format: LocaleFormat;
    readonly locale: Locale;
    readonly t: Translator<'common.entry'>;
}

interface ShownText<Text> {
    readonly text: Text;
    readonly translations: Translations | undefined;
}

export function shownBook(
    snapshot: BookSnapshot,
    language: BookLanguage,
): BookSnapshot {
    const { locale } = language;
    const { book, chapters, notes, parts } = snapshot;
    const title = shownText(book.title, book.titles, locale);
    const subtitle = shownText(book.subtitle, book.subtitles, locale);
    const volume = shownText(book.volume, book.volumes, locale);
    return {
        ...snapshot,
        book: {
            ...book,
            subtitle: subtitle.text,
            subtitles: subtitle.translations,
            title: title.text,
            titles: title.translations,
            volume: volume.text,
            volumes: volume.translations,
        },
        chapters: chapters.map((chapter) => ({
            ...withTitle(chapter, locale),
            ...numbered(EntryKind.Chapter, chapter, language),
        })),
        notes: notes.map((note) => {
            const { text, translations } = shownText(
                note.label,
                note.labels,
                locale,
            );
            return {
                ...withTitle(note, locale),
                label: text,
                labels: translations,
            };
        }),
        parts: parts.map((part) => ({
            ...withTitle(part, locale),
            ...numbered(EntryKind.Part, part, language),
        })),
    };
}

export function shownText<Text extends string | undefined>(
    text: Text,
    translations: Translations | undefined,
    locale: Locale,
): ShownText<string | Text> {
    const translated =
        locale === Locale.Persian ? undefined : translations?.[locale];
    return text === undefined || translated === undefined
        ? { text, translations }
        : {
              text: translated,
              translations: { ...translations, [Locale.Persian]: text },
          };
}

function numbered(
    kind: EntryKind.Chapter | EntryKind.Part,
    { label, number }: Readonly<{ label: string; number: number }>,
    { format, locale, t }: BookLanguage,
): { readonly label: string; readonly labels: Translations } {
    const isPersian = locale === Locale.Persian;
    return {
        label: t(kind === EntryKind.Part ? 'partNumber' : 'chapterNumber', {
            number: isPersian ? persianOrdinal(number) : format.number(number),
        }),
        labels: { [Locale.Persian]: label },
    };
}

function withTitle<
    Entry extends Readonly<{
        title: string;
        titles?: Translations | undefined;
    }>,
>(entry: Entry, locale: Locale): Entry {
    const { text, translations } = shownText(entry.title, entry.titles, locale);
    return { ...entry, title: text, titles: translations };
}
