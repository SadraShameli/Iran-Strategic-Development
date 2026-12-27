import { asc, count, eq, sql } from 'drizzle-orm';
import 'server-only';

import { DocumentKind } from '~/lib/book/corpus/enums';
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
    ResearchScan,
    type ResearchSearchRequest,
    type ResearchSearchResult,
} from '~/lib/book/research/researchSearch';
import { ResearchTexts } from '~/server/book/ResearchTexts';
import { db, type Queries } from '~/server/db';
import { researchDocuments } from '~/server/db/schema';
import { takeTurns } from '~/server/takeTurns';

export interface ResearchCounts {
    readonly countries: number;
    readonly documents: number;
}

export interface ResearchSearchOptions {
    readonly budgetMs?: number;
    readonly signal?: AbortSignal;
}

const DEFAULT_BUDGET_MS = 5000;

export class ResearchLibrary {
    readonly #texts: ResearchTexts;

    constructor(private readonly database: Queries = db) {
        this.#texts = new ResearchTexts(database);
    }

    async counts(): Promise<ResearchCounts> {
        const isCountry = eq(researchDocuments.kind, DocumentKind.Country);
        const [row] = await this.database
            .select({
                countries: sql`count(*) filter (where ${isCountry})`.mapWith(
                    Number,
                ),
                documents: count(),
            })
            .from(researchDocuments);
        return row ?? { countries: 0, documents: 0 };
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
    ): Promise<null | ResearchSearchResult> {
        const texts = await this.#texts.load(signal);
        if (texts.length === 0) return null;
        const scan = new ResearchScan(texts, request);
        const deadline = performance.now() + budgetMs;
        const rest = takeTurns();
        while (!scan.isComplete && performance.now() <= deadline) {
            scan.scanNext();
            await rest();
            signal?.throwIfAborted();
        }
        return scan.result();
    }

    async title(id: string): Promise<null | string> {
        if (!isResearchId(id)) return null;
        const [row] = await this.database
            .select({ title: researchDocuments.title })
            .from(researchDocuments)
            .where(eq(researchDocuments.id, id));
        return row?.title ?? null;
    }
}
