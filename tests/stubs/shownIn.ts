import type { BookSnapshot } from '~/lib/book/snapshot';
import type { Locale } from '~/lib/i18n/Locale';
import { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { shownBook } from '~/lib/i18n/shownBook';
import { textIn } from '~/lib/i18n/textIn';

export function shownIn(locale: Locale, snapshot: BookSnapshot): BookSnapshot {
    return shownBook(snapshot, {
        format: new LocaleFormat(locale, textIn(locale, 'common.format')),
        locale,
        t: textIn(locale, 'common.entry'),
    });
}
