import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import 'server-only';

import type { ResearchRecord } from '~/lib/book/research/researchRecord';

import { countOf } from '~/lib/book/corpus/displayText';
import { type ImportPlan, INDEX_FILE } from '~/lib/book/corpus/researchArchive';
import {
    CONTENT_DIRECTORY,
    contentPathOf,
    MANIFEST_FILE,
} from '~/lib/book/editing/contentPath';
import { parseResearchIndex } from '~/lib/book/research/researchIndex';
import { RevisionKind } from '~/lib/book/revisionKind';
import { mapWithConcurrency } from '~/lib/mapWithConcurrency';
import { sha256Of } from '~/server/book/atomicFiles';
import { ContentStore, SaveStatus } from '~/server/book/ContentStore';
import { isDirectory } from '~/server/book/files';
import {
    assertResearchChangesAllowed,
    ResearchArchive,
} from '~/server/book/ResearchArchive';
import { db, type Queries } from '~/server/db';

export interface ContentImportRequest {
    readonly canOverwrite: boolean;
    readonly folder: string;
    readonly isDryRun: boolean;
}

export interface ContentImportResult {
    readonly book: BookImport | null;
    readonly research: null | ResearchImport;
}

interface BookImport {
    readonly changed: readonly string[];
    readonly files: number;
    readonly removed: readonly string[];
}

interface BookPath {
    readonly file: string;
    readonly name: string;
}

interface ImportedFile {
    readonly modifiedAt: Date;
    readonly path: string;
    readonly text: string;
}

interface PlannedBook extends BookImport {
    readonly shas: ReadonlyMap<string, string>;
    readonly sources: readonly ImportedFile[];
}

interface PlannedResearch extends ResearchImport {
    readonly records: readonly ResearchRecord[];
}

interface ResearchImport {
    readonly documents: number;
    readonly plan: ImportPlan;
}

const BOOK_FOLDER = 'book';
const RESEARCH_FOLDER = 'research';
const IMPORT_AUTHOR = 'import';
const READ_CONCURRENCY = 16;

export class ContentImporter {
    constructor(private readonly database: Queries = db) {}

    async #planBook(folder: string): Promise<null | PlannedBook> {
        if (!(await isDirectory(folder))) return null;
        const sources = await bookFilesIn(folder);
        const shas = await new ContentStore(this.database).shas();
        const listed = new Set(sources.map((source) => source.path));
        return {
            changed: sources
                .filter(
                    ({ path: file, text }) => shas.get(file) !== sha256Of(text),
                )
                .map((source) => source.path),
            files: sources.length,
            removed: shas
                .keys()
                .filter((file) => !listed.has(file))
                .toArray(),
            shas,
            sources,
        };
    }

    async #planResearch(folder: string): Promise<null | PlannedResearch> {
        if (!(await isDirectory(folder))) return null;
        const records = await researchRecordsIn(folder);
        return {
            documents: records.length,
            plan: await new ResearchArchive(this.database).plan(records),
            records,
        };
    }

    async run({
        canOverwrite,
        folder,
        isDryRun,
    }: ContentImportRequest): Promise<ContentImportResult> {
        const [book, research, isBookEmpty] = await Promise.all([
            this.#planBook(path.join(folder, BOOK_FOLDER)),
            this.#planResearch(path.join(folder, RESEARCH_FOLDER)),
            new ContentStore(this.database).isEmpty(),
        ]);
        if (book === null && research === null) {
            throw new Error(
                `${folder} has no ${BOOK_FOLDER} or ${RESEARCH_FOLDER} folder`,
            );
        }
        if (!isDryRun) {
            if (book !== null && !isBookEmpty && !canOverwrite) {
                assertBookUnchanged(book);
            }
            if (research !== null) {
                assertResearchChangesAllowed(research.plan, canOverwrite);
            }
            await this.database.transaction(async (transaction) => {
                if (book !== null) {
                    await writeBook(new ContentStore(transaction), book);
                }
                if (research !== null) {
                    await new ResearchArchive(transaction).replaceWith(
                        research.records,
                        research.plan,
                    );
                }
            });
        }
        return { book, research };
    }
}

function assertBookUnchanged({ changed, removed }: BookImport): void {
    const affected = changed.length + removed.length;
    if (affected === 0) return;
    throw new Error(
        `The database already holds the book, and this import would replace or remove ${countOf(affected, 'file')} of it. See them with --dry-run, then run again with --yes; the current texts stay in the history.`,
    );
}

function assertUntouched(file: string, isUntouched: boolean): void {
    if (isUntouched) return;
    throw new Error(
        `${file} changed during the import; nothing was imported. Try again.`,
    );
}

async function bookFilesIn(folder: string): Promise<ImportedFile[]> {
    const names = await readdir(folder, { recursive: true });
    const paths = names
        .map((name) => ({
            file: contentPathOf(
                `${CONTENT_DIRECTORY}/${name.split(path.sep).join('/')}`,
            ),
            name,
        }))
        .filter((entry): entry is BookPath => entry.file !== null);
    if (paths.every(({ file }) => file !== MANIFEST_FILE)) {
        throw new Error(`${folder} has no book.yml`);
    }
    return Promise.all(
        paths.map(async ({ file, name }) => {
            const source = path.join(folder, name);
            const [text, { mtime }] = await Promise.all([
                readExactText(source),
                stat(source),
            ]);
            return { modifiedAt: mtime, path: file, text };
        }),
    );
}

async function readExactText(file: string): Promise<string> {
    const bytes = await readFile(file);
    try {
        return new TextDecoder('utf-8', {
            fatal: true,
            ignoreBOM: true,
        }).decode(bytes);
    } catch (error) {
        throw new Error(`${file} is not a UTF-8 text file`, { cause: error });
    }
}

async function researchRecordsIn(folder: string): Promise<ResearchRecord[]> {
    const { kinds } = parseResearchIndex(
        await readExactText(path.join(folder, INDEX_FILE)),
    );
    return mapWithConcurrency(
        kinds.flatMap((group) => group.documents),
        READ_CONCURRENCY,
        async ({ file, id, kind, parts, title, words }) => ({
            id,
            kind,
            parts,
            text: await readExactText(path.join(folder, ...file.split('/'))),
            title,
            words,
        }),
    );
}

async function writeBook(
    store: ContentStore,
    { changed, removed, shas, sources }: PlannedBook,
): Promise<void> {
    const changes = new Set(changed);
    for (const file of removed) {
        assertUntouched(
            file,
            await store.discard(file, shas.get(file) ?? '', IMPORT_AUTHOR),
        );
    }
    for (const { modifiedAt, path: file, text } of sources) {
        if (!changes.has(file)) continue;
        const { status } = await store.write(
            file,
            text,
            shas.get(file) ?? null,
            {
                author: IMPORT_AUTHOR,
                kind: RevisionKind.Imported,
                madeAt: modifiedAt,
            },
        );
        assertUntouched(file, status === SaveStatus.Saved);
    }
}
