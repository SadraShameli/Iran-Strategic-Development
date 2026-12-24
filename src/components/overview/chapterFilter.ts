import { parseTableView, writeTableView } from '~/lib/table/tableView';

export const CHAPTERS_ANCHOR = 'chapters';
export const CHAPTERS_SCOPE = 'chapters';
export const CHAPTERS_SIZE = 25;
export const PART_COLUMN = 'part';

const OUTSIDE_PARTS = 'none';

export function partChaptersHref(
    pathname: string,
    params: URLSearchParams,
    part: null | number,
): string {
    const search = writeTableView(
        {
            ...parseTableView(
                new URLSearchParams(),
                CHAPTERS_SCOPE,
                CHAPTERS_SIZE,
            ),
            filters: { [PART_COLUMN]: partFilterValue(part) },
        },
        params,
        CHAPTERS_SCOPE,
        CHAPTERS_SIZE,
    ).toString();
    return `${pathname}?${search}#${CHAPTERS_ANCHOR}`;
}

export function partFilterValue(part: null | number): string {
    return part === null ? OUTSIDE_PARTS : String(part);
}
