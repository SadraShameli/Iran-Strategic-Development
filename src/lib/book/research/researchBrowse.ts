import type {
    ResearchIndex,
    ResearchIndexEntry,
} from '~/lib/book/research/researchIndex';

import { researchCitationPath } from '~/lib/book/research/researchPaths';
import { textMatcher } from '~/lib/book/search/textMatcher';

export function documentCount(index: ResearchIndex): number {
    return index.kinds.reduce((sum, group) => sum + group.documents.length, 0);
}

export function filterResearchIndex(
    index: ResearchIndex,
    filter: string,
): ResearchIndex {
    const isMatch = textMatcher(filter);
    if (isMatch === null) return index;
    return {
        kinds: index.kinds
            .map((group) => ({
                ...group,
                documents: group.documents.filter(
                    (document) =>
                        isMatch(document.title) || isMatch(document.id),
                ),
            }))
            .filter((group) => group.documents.length > 0),
    };
}

export function findIndexEntry(
    index: ResearchIndex,
    id: string,
): null | ResearchIndexEntry {
    for (const group of index.kinds) {
        const found = group.documents.find((document) => document.id === id);
        if (found !== undefined) return found;
    }
    return null;
}

export function researchCitation(
    id: string,
    line: null | number,
    section: null | string,
): string {
    const place = line === null ? '' : `:${String(line)}`;
    const file = `\`${researchCitationPath(id)}${place}\``;
    return section === null ? file : `${file}, section «${section}»`;
}
