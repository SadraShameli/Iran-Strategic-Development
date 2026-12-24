import { count, max, sql } from 'drizzle-orm';
import 'server-only';

import { compareText } from '~/lib/book/compareText';
import {
    type ResearchText,
    researchTextOf,
} from '~/lib/book/research/researchDocument';
import { db, type Queries } from '~/server/db';
import { researchDocuments } from '~/server/db/schema';

interface LoadedTexts {
    readonly texts: Promise<readonly ResearchText[]>;
    readonly version: string;
}

export class ResearchTexts {
    #loaded: LoadedTexts | null = null;

    constructor(private readonly database: Queries = db) {}

    async #read(): Promise<readonly ResearchText[]> {
        const rows = await this.database
            .select({ id: researchDocuments.id, text: researchDocuments.text })
            .from(researchDocuments);
        return rows
            .toSorted((a, b) => compareText(a.id, b.id))
            .map(({ id, text }) => researchTextOf(id, text));
    }

    async #version(): Promise<string> {
        const [row] = await this.database
            .select({
                documents: count(),
                importedAt: sql<
                    null | string
                >`${max(researchDocuments.importedAt)}::text`,
            })
            .from(researchDocuments);
        return `${row?.documents ?? 0}:${row?.importedAt ?? ''}`;
    }

    async load(signal?: AbortSignal): Promise<readonly ResearchText[]> {
        const version = await this.#version();
        signal?.throwIfAborted();
        if (this.#loaded?.version !== version) {
            this.#loaded = { texts: this.#read(), version };
        }
        const loaded = this.#loaded;
        try {
            const texts = await loaded.texts;
            signal?.throwIfAborted();
            return texts;
        } catch (error) {
            if (signal?.aborted !== true && this.#loaded === loaded) {
                this.#loaded = null;
            }
            throw error;
        }
    }
}
