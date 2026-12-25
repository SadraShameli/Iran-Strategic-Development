import { count, max, sql } from 'drizzle-orm';
import 'server-only';

import { compareText } from '~/lib/book/compareText';
import {
    readResearchText,
    type ResearchText,
} from '~/lib/book/research/researchText';
import { db, type Queries } from '~/server/db';
import { researchDocuments } from '~/server/db/schema';
import { takeTurns } from '~/server/takeTurns';

interface LoadedTexts {
    readonly texts: Promise<readonly ResearchText[]>;
    readonly version: string;
}

export class ResearchTexts {
    #loaded: LoadedTexts | null = null;

    constructor(private readonly database: Queries = db) {}

    async #forgetFailed(loaded: LoadedTexts): Promise<void> {
        try {
            await loaded.texts;
        } catch {
            if (this.#loaded === loaded) this.#loaded = null;
        }
    }

    async #read(): Promise<readonly ResearchText[]> {
        const rows = await this.database
            .select({ id: researchDocuments.id, text: researchDocuments.text })
            .from(researchDocuments);
        const texts: ResearchText[] = [];
        const rest = takeTurns();
        const ordered = rows.toSorted((a, b) => compareText(a.id, b.id));
        for (const { id, text } of ordered) {
            const reading = readResearchText(id, text);
            let step = reading.next();
            while (step.done !== true) {
                await rest();
                step = reading.next();
            }
            texts.push(step.value);
        }
        return texts;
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
            void this.#forgetFailed(this.#loaded);
        }
        const texts = await this.#loaded.texts;
        signal?.throwIfAborted();
        return texts;
    }
}
