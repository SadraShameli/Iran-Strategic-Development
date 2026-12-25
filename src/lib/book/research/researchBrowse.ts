import type {
    ResearchIndex,
    ResearchIndexEntry,
} from '~/lib/book/research/researchIndex';

export interface Neighbours {
    readonly next: null | ResearchIndexEntry;
    readonly previous: null | ResearchIndexEntry;
}

export function documentsOf(index: ResearchIndex): ResearchIndexEntry[] {
    return index.kinds.flatMap((group) => group.documents);
}

export function neighboursOf(
    documents: readonly ResearchIndexEntry[],
    id: string,
): Neighbours {
    const place = documents.findIndex((document) => document.id === id);
    return place === -1
        ? { next: null, previous: null }
        : {
              next: documents[place + 1] ?? null,
              previous: documents[place - 1] ?? null,
          };
}
