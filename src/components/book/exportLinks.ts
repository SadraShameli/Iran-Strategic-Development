import type { ExportLink } from '~/components/book/DownloadMenu';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { MessageKey, Translator } from '~/lib/i18n/Translator';

import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';

const EXPORT_PATH = '/api/book/export';
const OWNER_LABELS: Readonly<
    Record<EntryKind.Chapter | EntryKind.Note, MessageKey<'book'>>
> = {
    [EntryKind.Chapter]: 'download.thisChapter',
    [EntryKind.Note]: 'download.thisNote',
};

export function exportLinks(
    source: Pick<BookSnapshot, 'chapters' | 'notes'>,
    page: number,
    t: Translator<'book'>,
    format: LocaleFormat,
): ExportLink[] {
    const isOnPage = (entry: {
        readonly pages: { end: number; start: number };
    }) => entry.pages.start <= page && page <= entry.pages.end;
    const chapter = source.chapters.find(isOnPage);
    const note = chapter ? undefined : source.notes.find(isOnPage);
    const owner = chapter
        ? { entry: chapter, kind: EntryKind.Chapter as const }
        : note
          ? { entry: note, kind: EntryKind.Note as const }
          : null;
    const pageLink = {
        fileName: '',
        href: pageRangeHref(page, page),
        label: t('download.thisPage', {
            pages: format.pageRange({ end: page, start: page }),
        }),
    };
    if (!owner) return [pageLink];
    return [
        {
            fileName: '',
            href: `${EXPORT_PATH}?${owner.kind}=${String(owner.entry.number)}`,
            label: t(OWNER_LABELS[owner.kind], {
                pages: format.pageRange(owner.entry.pages),
            }),
        },
        pageLink,
    ];
}

export function pageRangeHref(first: number, last: number): string {
    const start = Math.min(first, last);
    const end = Math.max(first, last);
    return `${EXPORT_PATH}?pages=${String(start)}-${String(end)}`;
}
