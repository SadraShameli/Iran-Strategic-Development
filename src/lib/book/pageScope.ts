import type { OutlineLocation } from '~/lib/book/outline';
import type { PageSpan } from '~/lib/book/snapshot';

import { oneOf } from '~/lib/guards';

export enum PageScope {
    All = 'all',
    Chapter = 'chapter',
}

export const isPageScope = oneOf(PageScope);

export function scopedPages(
    location: null | OutlineLocation,
    scope: PageScope,
    pageCount: number,
): PageSpan {
    const entry = location?.chapter ?? location?.note;
    return entry && scope === PageScope.Chapter
        ? entry.pages
        : { end: pageCount, start: 1 };
}
