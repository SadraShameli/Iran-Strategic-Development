import 'server-only';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { compareText } from '~/lib/book/compareText';
import {
    type Classification,
    classifyFileName,
} from '~/lib/book/corpus/classifyFileName';
import { detectParts } from '~/lib/book/corpus/detectParts';
import {
    documentName,
    quote,
    visibleName,
} from '~/lib/book/corpus/displayText';
import {
    type KnownTitle,
    parseKnownTitles,
} from '~/lib/book/corpus/knownTitles';
import {
    findIdClashes,
    type ImportPlan,
    renderResearchFile,
} from '~/lib/book/corpus/researchArchive';
import {
    inIndexOrder,
    type ResearchRecord,
} from '~/lib/book/research/researchRecord';
import { cleanDocument } from '~/lib/book/rules/rulesByKind';
import { mapWithConcurrency } from '~/lib/mapWithConcurrency';
import { sha256File } from '~/server/book/atomicFiles';
import { type ArchiveExtractor, BsdtarTool } from '~/server/book/BsdtarTool';
import { MarkdownCache } from '~/server/book/MarkdownCache';
import {
    assertResearchDeletionsAllowed,
    ResearchArchive,
} from '~/server/book/ResearchArchive';

export interface ImportRequest {
    readonly canDelete: boolean;
    readonly inputs: readonly string[];
    readonly isDryRun: boolean;
    readonly titles?: string;
}

export interface ImportResult {
    readonly cached: number;
    readonly documents: number;
    readonly plan: ImportPlan;
    readonly removedBlocks: number;
}

interface ImportedDocument {
    readonly isCached: boolean;
    readonly record: ResearchRecord;
    readonly removed: number;
}

interface SourceFile {
    readonly classification: Classification;
    readonly path: string;
}

const CONVERSION_CONCURRENCY = 4;
const ZIP_EXTENSION = '.zip';
const DOCX_EXTENSION = '.docx';
const WORD_LOCK_PREFIX = '~$';
const SKIPPED_FOLDERS: ReadonlySet<string> = new Set(['__MACOSX']);
const TEMPORARY_PREFIX = 'corpus-import-';

export class ResearchImporter {
    constructor(
        private readonly cache = new MarkdownCache(),
        private readonly extractor: ArchiveExtractor = new BsdtarTool(),
        private readonly archive: Pick<
            ResearchArchive,
            'plan' | 'replaceWith'
        > = new ResearchArchive(),
    ) {}

    private async collect(
        inputs: readonly string[],
        knownTitles: readonly KnownTitle[],
        temporary: string[],
    ): Promise<SourceFile[]> {
        const lists = await Promise.all(
            inputs.map(async (input) => {
                if (await isDirectory(input))
                    return sourcesIn(input, knownTitles);
                if (!input.toLowerCase().endsWith(ZIP_EXTENSION)) {
                    throw new Error(
                        `${input} is neither a folder nor a .zip download`,
                    );
                }
                const folder = await mkdtemp(
                    path.join(tmpdir(), TEMPORARY_PREFIX),
                );
                temporary.push(folder);
                await this.extractor.extract(input, folder);
                return sourcesIn(folder, knownTitles);
            }),
        );
        return lists.flat();
    }

    private async importDocument(
        source: SourceFile,
        isDryRun: boolean,
    ): Promise<ImportedDocument> {
        const sha256 = await sha256File(source.path);
        const { isCached, markdown } = await this.cache.markdownFor(
            source.path,
            sha256,
            { isReadOnly: isDryRun },
        );
        const { classification } = source;
        const cleaned = cleanDocument(markdown, classification.kind);
        const file = renderResearchFile({
            body: cleaned.body,
            classification,
            sha256,
        });
        const offset = file.bodyStartLine - 1;
        const parts = detectParts(cleaned.body);
        return {
            isCached,
            record: {
                id: classification.id,
                kind: classification.kind,
                parts: parts.map(({ end, start, title }) => ({
                    end: end + offset,
                    start: start + offset,
                    title,
                })),
                text: file.text,
                title: classification.title,
                words: parts.reduce((sum, part) => sum + part.words, 0),
            },
            removed: cleaned.removed,
        };
    }

    async run(
        request: ImportRequest,
        onProgress?: (done: number, total: number) => void,
    ): Promise<ImportResult> {
        const temporary: string[] = [];
        try {
            const sources = await this.collect(
                request.inputs,
                await knownTitlesIn(request.titles),
                temporary,
            );
            if (sources.length === 0) {
                throw new Error(
                    `No .docx files found in ${request.inputs.join(', ')}`,
                );
            }
            assertImportable(sources);
            onProgress?.(0, sources.length);
            let done = 0;
            const documents = await mapWithConcurrency(
                sources,
                CONVERSION_CONCURRENCY,
                async (source) => {
                    const document = await this.importDocument(
                        source,
                        request.isDryRun,
                    );
                    done++;
                    onProgress?.(done, sources.length);
                    return document;
                },
            );
            const records = inIndexOrder(
                documents.map((document) => document.record),
            );
            const plan = await this.archive.plan(records);
            if (!request.isDryRun) {
                assertResearchDeletionsAllowed(plan, request.canDelete);
                await this.archive.replaceWith(records, plan);
            }
            return {
                cached: documents.filter((document) => document.isCached)
                    .length,
                documents: documents.length,
                plan,
                removedBlocks: documents.reduce(
                    (sum, document) => sum + document.removed,
                    0,
                ),
            };
        } finally {
            await Promise.all(
                temporary.map((folder) =>
                    rm(folder, { force: true, recursive: true }),
                ),
            );
        }
    }
}

function assertImportable(sources: readonly SourceFile[]): void {
    const seen = new Set<string>();
    for (const { classification } of sources) {
        if (seen.has(classification.fileName)) {
            throw new Error(
                `${quote(documentName(classification.fileName))} appears in more than one input; import each export once`,
            );
        }
        seen.add(classification.fileName);
    }
    const clashes = findIdClashes(
        sources.map((source) => source.classification),
    );
    if (clashes.length === 0) return;
    const lines = clashes.map(
        (clash) =>
            `${clash.id}: ${clash.fileNames
                .map((fileName) => quote(visibleName(fileName)))
                .join(' and ')}`,
    );
    throw new Error(
        `These files would become the same research document; rename them in Drive and export again:\n${lines.join('\n')}`,
    );
}

async function docxFilesIn(folder: string): Promise<string[]> {
    const entries = await readdir(folder, {
        recursive: true,
        withFileTypes: true,
    });
    return entries
        .filter(
            (entry) =>
                entry.isFile() &&
                isDocumentName(entry.name) &&
                !isSkippedFolder(path.relative(folder, entry.parentPath)),
        )
        .map((entry) => path.join(entry.parentPath, entry.name))
        .toSorted(compareText);
}

async function isDirectory(input: string): Promise<boolean> {
    try {
        const info = await stat(input);
        return info.isDirectory();
    } catch {
        throw new Error(`${input} does not exist`);
    }
}

function isDocumentName(name: string): boolean {
    return (
        name.toLowerCase().endsWith(DOCX_EXTENSION) &&
        !name.startsWith('.') &&
        !name.startsWith(WORD_LOCK_PREFIX)
    );
}

function isSkippedFolder(relative: string): boolean {
    return relative
        .split(path.sep)
        .some(
            (segment) =>
                segment.startsWith('.') || SKIPPED_FOLDERS.has(segment),
        );
}

async function knownTitlesIn(
    file: string | undefined,
): Promise<readonly KnownTitle[]> {
    if (file === undefined) return [];
    const text = await readFile(file, 'utf8');
    try {
        return parseKnownTitles(text);
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`${file} is not a list of titles: ${reason}`, {
            cause: error,
        });
    }
}

async function sourcesIn(
    folder: string,
    knownTitles: readonly KnownTitle[],
): Promise<SourceFile[]> {
    const files = await docxFilesIn(folder);
    return files.map((file) => ({
        classification: classifyFileName(path.basename(file), knownTitles),
        path: file,
    }));
}
