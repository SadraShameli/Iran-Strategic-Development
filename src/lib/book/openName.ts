import type { BookSnapshot } from '~/lib/book/snapshot';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { entryOfFile } from '~/lib/book/editing/editTargets';
import { entryName } from '~/lib/book/labels';
import { Outline } from '~/lib/book/outline';

export function chapterNameAt(
    snapshot: BookSnapshot,
    page: null | number,
): null | string {
    if (page === null) return null;
    const { chapter, note } = Outline.fromSnapshot(snapshot).locate(page);
    const entry = chapter ?? note;
    return entry ? entryName(entry) : null;
}

export function fileName(
    snapshot: BookSnapshot | null,
    file: string,
    manifestName: string,
    openedTitle: null | string = null,
): null | string {
    if (file === MANIFEST_FILE) return manifestName;
    const found = snapshot ? entryOfFile(snapshot, file) : null;
    return found ? entryName(found.entry) : openedTitle;
}
