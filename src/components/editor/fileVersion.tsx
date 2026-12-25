'use client';

import { useTranslations } from 'next-intl';

import type { FileVersion } from '~/components/editor/BookApi';
import type { MessageKey } from '~/lib/i18n/Translator';

import { Badge } from '~/components/ui/badge';
import { LOCAL_AUTHOR } from '~/lib/access/localAuthor';
import { RevisionKind } from '~/lib/book/revisionKind';
import { useFormat } from '~/lib/i18n/useFormat';

export const VERSION_LABELS = {
    [RevisionKind.Created]: 'kinds.created',
    [RevisionKind.Imported]: 'kinds.imported',
    [RevisionKind.Removed]: 'kinds.removed',
    [RevisionKind.Restored]: 'kinds.restored',
    [RevisionKind.Saved]: 'kinds.saved',
} as const satisfies Record<RevisionKind, MessageKey<'editor.history'>>;

export function CurrentBadge() {
    const t = useTranslations('editor.history');
    return <Badge variant="outline">{t('current')}</Badge>;
}

export function focusNow(element: HTMLElement | null): void {
    element?.focus();
}

export function hasText({ kind }: FileVersion): boolean {
    return kind !== RevisionKind.Removed;
}

export function useByline(now: number): (version: FileVersion) => string {
    const format = useFormat();
    const t = useTranslations('editor.history');
    return ({ author, date, kind }) => {
        const when = format.dateTime(date, now);
        return kind === RevisionKind.Imported
            ? when
            : t('byline', {
                  author: author === LOCAL_AUTHOR ? t('noAuthor') : author,
                  date: when,
              });
    };
}
