import type { BookSnapshot, SnapshotBlock } from '~/lib/book/snapshot';

import {
    BookSearch,
    type SearchRequest,
    type SearchResult,
} from '~/lib/book/search/BookSearch';

export interface ScopedSearchRequest extends SearchRequest {
    readonly note?: number;
}

export interface Searcher {
    search(request: ScopedSearchRequest): SearchResult;
}

class SearcherCache {
    #searcher: null | Searcher = null;
    #version: null | string = null;

    for(snapshot: BookSnapshot): Searcher {
        if (this.#searcher === null || this.#version !== snapshot.version) {
            this.#searcher = new SnapshotSearcher(snapshot.blocks);
            this.#version = snapshot.version;
        }
        return this.#searcher;
    }
}

class SnapshotSearcher implements Searcher {
    readonly #blocks: readonly SnapshotBlock[];
    readonly #book: BookSearch;
    readonly #notes = new Map<number, BookSearch>();

    constructor(blocks: readonly SnapshotBlock[]) {
        this.#blocks = blocks;
        this.#book = new BookSearch(blocks);
    }

    #noteSearch(note: number): BookSearch {
        const known = this.#notes.get(note);
        if (known) return known;
        const created = new BookSearch(
            this.#blocks.filter((block) => block.note === note),
        );
        this.#notes.set(note, created);
        return created;
    }

    search({ note, ...request }: ScopedSearchRequest): SearchResult {
        return note === undefined
            ? this.#book.search(request)
            : this.#noteSearch(note).search(request);
    }
}

const searchers = new SearcherCache();

export function createSearcher(snapshot: BookSnapshot): Searcher {
    return searchers.for(snapshot);
}
