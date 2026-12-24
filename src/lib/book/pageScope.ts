import { z } from 'zod';

import type { OutlineLocation } from '~/lib/book/outline';
import type { PageSpan } from '~/lib/book/snapshot';

export enum PageScope {
    All = 'all',
    Chapter = 'chapter',
}

export function isPageScope(value: string): value is PageScope {
    return z.enum(PageScope).safeParse(value).success;
}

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
