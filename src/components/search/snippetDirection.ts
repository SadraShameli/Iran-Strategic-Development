import type { SnippetSegment } from '~/lib/book/search/BookSearch';

import { textDirection } from '~/lib/book/textDirection';
import { TextDirection } from '~/lib/i18n/Locale';

export function snippetDirection(
    segments: readonly SnippetSegment[],
): TextDirection {
    return (
        textDirection(segments.map(({ text }) => text).join('')) ??
        TextDirection.RightToLeft
    );
}
