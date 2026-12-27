import { readFile } from 'node:fs/promises';
import 'server-only';

import { LOCAL_AUTHOR } from '~/lib/access/localAuthor';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { fillTranslations } from '~/lib/book/editing/manifestEdits';
import { parseTitleList } from '~/lib/book/editing/titleList';
import { headingTitle } from '~/lib/book/markdown';
import { RevisionKind } from '~/lib/book/revisionKind';
import type { Translations } from '~/lib/book/translations';
import { ContentStore, SaveStatus } from '~/server/book/ContentStore';
import { db, type Queries } from '~/server/db';

export interface TranslationImportRequest {
    readonly canWrite: boolean;
    readonly file: string;
}

export interface TranslationImportResult {
    readonly filled: readonly string[];
    readonly isWritten: boolean;
    readonly kept: readonly string[];
    readonly missing: readonly string[];
    readonly unused: readonly string[];
}

export class TranslationImporter {
    constructor(private readonly database: Queries = db) {}

    async run({
        canWrite,
        file,
    }: TranslationImportRequest): Promise<TranslationImportResult> {
        const known = await titleListIn(file);
        return this.database.transaction(async (transaction) => {
            const store = new ContentStore(transaction);
            const current = await store.lock(MANIFEST_FILE);
            if (current === null) {
                throw new Error('The database has no book yet.');
            }
            const result = fillTranslations(
                current.text,
                await ownTitlesIn(store),
                known,
            );
            if (!result.ok) throw new Error(result.error);
            const { filled, kept, missing, text, unused } = result;
            const isWritten = canWrite && filled.length > 0;
            if (isWritten) {
                const { status } = await store.write(
                    MANIFEST_FILE,
                    text,
                    current.sha256,
                    { author: LOCAL_AUTHOR, kind: RevisionKind.Saved },
                );
                if (status === SaveStatus.Conflict) {
                    throw new Error(
                        `${MANIFEST_FILE} changed in the meantime; nothing was written. Try again.`,
                    );
                }
            }
            return { filled, isWritten, kept, missing, unused };
        });
    }
}

async function ownTitlesIn(store: ContentStore): Promise<Map<string, string>> {
    const manuscript = await store.titles();
    const { manifest } = manuscript.readManifest();
    if (manifest === null) return new Map();
    return new Map(
        Array.from(manuscript.chapterSources(manifest), ([file, text]) => [
            file,
            headingTitle(text) ?? '',
        ]),
    );
}

async function titleListIn(file: string): Promise<Map<string, Translations>> {
    const text = await readFile(file, 'utf8');
    try {
        return parseTitleList(text);
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`${file} is not a list of titles: ${reason}`, {
            cause: error,
        });
    }
}
