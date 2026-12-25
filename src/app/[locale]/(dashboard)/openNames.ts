import 'server-only';

import { bookStore } from '~/app/api/book/http';
import { researchLibrary } from '~/app/api/research/library';
import {
    parseBookRequest,
    resolveRequestedPage,
} from '~/components/book/bookLocation';
import { parseSearchParams } from '~/components/search/searchLocation';
import { parseEditRequest } from '~/lib/book/editing/editTargets';
import { chapterNameAt, fileName } from '~/lib/book/openName';
import { parseResearchLocation } from '~/lib/book/research/researchLocation';
import { isMember } from '~/server/access/requireMember';

type PageQuery = Promise<Record<string, string | string[] | undefined>>;

export async function openChapterName(
    query: PageQuery,
): Promise<null | string> {
    const request = parseBookRequest(await paramsOf(query));
    if (!(await isMember())) return null;
    const store = await bookStore();
    const snapshot = await store.read();
    return snapshot === null
        ? null
        : chapterNameAt(snapshot, resolveRequestedPage(request, snapshot));
}

export async function openDocumentName(
    query: PageQuery,
): Promise<null | string> {
    const { doc } = parseResearchLocation(await paramsOf(query));
    return doc === null || !(await isMember())
        ? null
        : researchLibrary.title(doc);
}

export async function openFileName(
    query: PageQuery,
    manifestName: string,
): Promise<null | string> {
    const { file } = parseEditRequest(await paramsOf(query));
    if (file === null || !(await isMember())) return null;
    const store = await bookStore();
    return fileName(await store.read(), file, manifestName);
}

export async function searchedWord(query: PageQuery): Promise<string> {
    return parseSearchParams(await paramsOf(query)).query;
}

async function paramsOf(query: PageQuery): Promise<URLSearchParams> {
    return new URLSearchParams(
        Object.entries(await query).flatMap(([name, value = []]) =>
            [value].flat().map((text) => [name, text]),
        ),
    );
}
