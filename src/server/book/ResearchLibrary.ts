import { asc, eq } from 'drizzle-orm';
import 'server-only';

import type { TimedSearchResult } from '~/lib/book/research/researchSchemas';

import {
    isResearchId,
    parseResearchDocument,
    type ResearchDocument,
} from '~/lib/book/research/researchDocument';
import {
    type ResearchIndex,
    researchIndexOf,
} from '~/lib/book/research/researchIndex';
import {
    type ResearchSearchRequest,
    searchResearch,
} from '~/lib/book/research/researchSearch';
import { ResearchTexts } from '~/server/book/ResearchTexts';
import { db, type Queries } from '~/server/db';
import { researchDocuments } from '~/server/db/schema';

export interface ResearchSearchOptions {
    readonly budgetMs?: number;
    readonly signal?: AbortSignal;
}

const DEFAULT_BUDGET_MS = 500;

export class ResearchLibrary {
    readonly #texts: ResearchTexts;

    constructor(private readonly database: Queries = db) {
        this.#texts = new ResearchTexts(database);
    }

    async document(
        id: string,
        signal?: AbortSignal,
    ): Promise<null | ResearchDocument> {
        if (!isResearchId(id)) return null;
        const [row] = await this.database
            .select({ text: researchDocuments.text })
            .from(researchDocuments)
            .where(eq(researchDocuments.id, id));
        signal?.throwIfAborted();
        return row === undefined ? null : parseResearchDocument(id, row.text);
    }

    async index(signal?: AbortSignal): Promise<null | ResearchIndex> {
        const entries = await this.database
            .select({
                id: researchDocuments.id,
                kind: researchDocuments.kind,
                parts: researchDocuments.parts,
                title: researchDocuments.title,
                words: researchDocuments.words,
            })
            .from(researchDocuments)
            .orderBy(asc(researchDocuments.position));
        signal?.throwIfAborted();
        return entries.length === 0 ? null : researchIndexOf(entries);
    }

    async isImported(): Promise<boolean> {
        const rows = await this.database
            .select({ id: researchDocuments.id })
            .from(researchDocuments)
            .limit(1);
        return rows.length > 0;
    }

    async search(
        request: ResearchSearchRequest,
        { budgetMs = DEFAULT_BUDGET_MS, signal }: ResearchSearchOptions = {},
    ): Promise<null | TimedSearchResult> {
        const started = performance.now();
        const texts = await this.#texts.load(signal);
        if (texts.length === 0) return null;
        const deadline = performance.now() + budgetMs;
        const result = searchResearch(
            texts,
            request,
            () => signal?.aborted === true || performance.now() > deadline,
        );
        signal?.throwIfAborted();
        return {
            ...result,
            elapsedMs: Math.round(performance.now() - started),
        };
    }
}
