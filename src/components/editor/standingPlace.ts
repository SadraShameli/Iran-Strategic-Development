import type { PlaceName } from '~/lib/book/editing/structurePlaces';
import type { Translator } from '~/lib/i18n/Translator';

import { EntryKind } from '~/lib/book/snapshot';

export function standingPlace(
    { after, part }: PlaceName,
    kind: EntryKind,
    t: Translator<'editor'>,
): string {
    if (part !== null) {
        return after === null
            ? t('place.now.partStart', { part })
            : t('place.now.inPart', { name: after, part });
    }
    if (after === null) return t('place.now.bookStart');
    return t(
        kind === EntryKind.Chapter ? 'place.now.outside' : 'place.now.after',
        {
            name: after,
        },
    );
}
