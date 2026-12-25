import type { DiffStats } from '~/lib/book/editing/diffRows';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

export function changeText(
    { added, removed }: DiffStats,
    t: Translator<'editor.diff'>,
    format: LocaleFormat,
): string {
    const values = {
        added,
        addedLines: format.count(added),
        removed,
        removedLines: format.count(removed),
    };
    if (added > 0 && removed > 0) return t('addedAndRemoved', values);
    if (added > 0) return t('added', values);
    return removed > 0 ? t('removed', values) : t('onlyEmpty');
}
