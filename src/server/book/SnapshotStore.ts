import 'server-only';
import { createHash } from 'node:crypto';
import {
    mkdir,
    readdir,
    readFile,
    rename,
    rm,
    stat,
    writeFile,
} from 'node:fs/promises';
import path from 'node:path';

import {
    type BookInfo,
    type BookSnapshot,
    type BuildInfo,
    emptySnapshot,
    type SnapshotCheck,
    withBuild,
} from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { isDirectory, isFile, modifiedAt, pathsIn } from '~/server/book/files';

export interface RawSnapshot {
    readonly body: string;
    readonly etag: string;
}

interface BuildRefresh {
    readonly checks?: readonly SnapshotCheck[];
    readonly manifestSha?: string;
}

const SNAPSHOT_FILE = 'book.snapshot.json';
const VERSIONS_DIRECTORY = 'versions';
const SOURCES_DIRECTORY = 'sources';
const DRAFTS_DIRECTORY = 'drafts';
const HIGHLIGHT_DIRECTORY = 'search';
export const EXPORTS_DIRECTORY = 'exports';
export const DRAFT_PDF = 'book.pdf';
const KEPT_VERSIONS = 3;
const VERSION_ID = /^[\da-f]{64}$/u;
const HIGHLIGHT_ID = /^[\da-f]{40}$/u;
const VERSION_FILE = /^(?<id>[\da-f]{64})\.pdf$/u;
const ABANDONED_AFTER_MS = 60 * 60 * 1000;

export class SnapshotStore {
    private static readonly shared = new Map<string, SnapshotStore>();

    static async open(): Promise<SnapshotStore> {
        const workspace = await BookWorkspace.open();
        return this.sharedIn(workspace.outputDirectory);
    }

    static sharedIn(outputDirectory: string): SnapshotStore {
        const known = this.shared.get(outputDirectory);
        if (known) return known;
        const store = new SnapshotStore(outputDirectory);
        this.shared.set(outputDirectory, store);
        return store;
    }

    private cached:
        undefined | { readonly key: string; readonly raw: RawSnapshot };

    private parsed:
        | undefined
        | {
              readonly raw: RawSnapshot;
              readonly snapshot: BookSnapshot | null;
          };

    constructor(private readonly outputDirectory: string) {}

    private get draftsDirectory(): string {
        return path.join(this.outputDirectory, DRAFTS_DIRECTORY);
    }

    private get sourcesDirectory(): string {
        return path.join(this.outputDirectory, SOURCES_DIRECTORY);
    }

    private get versionsDirectory(): string {
        return path.join(this.outputDirectory, VERSIONS_DIRECTORY);
    }

    private async prune(current: string): Promise<void> {
        const kept = await newestVersions(this.versionsDirectory, current);
        const [versions, sources] = await Promise.all([
            readdir(this.versionsDirectory),
            readdir(this.sourcesDirectory),
        ]);
        const stale = [
            ...versions
                .filter((name) => !kept.has(versionOf(name) ?? ''))
                .map((name) => path.join(this.versionsDirectory, name)),
            ...sources
                .filter((name) => !kept.has(name))
                .map((name) => path.join(this.sourcesDirectory, name)),
        ];
        await Promise.all(stale.map(remove));
    }

    private snapshotIn(raw: RawSnapshot): BookSnapshot | null {
        if (this.parsed?.raw !== raw) {
            const { data = null } = bookSnapshotSchema.safeParse(
                parseJson(raw.body),
            );
            this.parsed = { raw, snapshot: data };
        }
        return this.parsed.snapshot;
    }

    private async sweepAbandoned(): Promise<void> {
        const [drafts, ...hidden] = await Promise.all([
            pathsIn(this.draftsDirectory),
            pathsIn(this.outputDirectory),
            pathsIn(this.highlightDirectory),
            pathsIn(path.join(this.outputDirectory, EXPORTS_DIRECTORY)),
        ]);
        const unfinished = hidden
            .flat()
            .filter((file) => path.basename(file).startsWith('.'));
        await Promise.all(
            [...drafts, ...unfinished].map(async (file) => {
                const modified = await modifiedAt(file);
                if (modified === null) return;
                if (Date.now() - modified > ABANDONED_AFTER_MS) {
                    await remove(file);
                }
            }),
        );
    }

    get file(): string {
        return path.join(this.outputDirectory, SNAPSHOT_FILE);
    }

    get highlightDirectory(): string {
        return path.join(this.outputDirectory, HIGHLIGHT_DIRECTORY);
    }

    async adopt(draft: string, version: string): Promise<void> {
        if (!VERSION_ID.test(version)) {
            throw new Error(`${version} is not a PDF version id`);
        }
        await Promise.all([
            mkdir(this.versionsDirectory, { recursive: true }),
            mkdir(this.sourcesDirectory, { recursive: true }),
        ]);
        await rename(
            path.join(draft, DRAFT_PDF),
            path.join(this.versionsDirectory, `${version}.pdf`),
        );
        const source = path.join(this.sourcesDirectory, version);
        if (!(await isDirectory(source))) await rename(draft, source);
        await this.prune(version);
    }

    async discardDraft(draft: string): Promise<void> {
        await remove(draft);
    }

    async hasVersion(version: string): Promise<boolean> {
        const pdf = this.pdfPath(version);
        const [hasPdf, source] = await Promise.all([
            pdf === null ? false : isFile(pdf),
            this.sourceOf(version),
        ]);
        return hasPdf && source !== null;
    }

    isReadable(raw: RawSnapshot): boolean {
        return this.snapshotIn(raw) !== null;
    }

    async newDraft(): Promise<string> {
        await mkdir(this.draftsDirectory, { recursive: true });
        await this.sweepAbandoned();
        const draft = path.join(this.draftsDirectory, crypto.randomUUID());
        await mkdir(draft);
        return draft;
    }

    pdfPath(id: string): null | string {
        if (VERSION_ID.test(id)) {
            return path.join(this.versionsDirectory, `${id}.pdf`);
        }
        return HIGHLIGHT_ID.test(id)
            ? path.join(this.highlightDirectory, `${id}.pdf`)
            : null;
    }

    async read(): Promise<BookSnapshot | null> {
        const raw = await this.readRaw();
        return raw === null ? null : this.snapshotIn(raw);
    }

    async readRaw(): Promise<null | RawSnapshot> {
        let key: string;
        try {
            const info = await stat(this.file);
            key = `${info.ino}:${info.mtimeMs}:${info.size}`;
        } catch {
            return null;
        }
        if (this.cached?.key === key) return this.cached.raw;
        const body = await readFile(this.file, 'utf8');
        const raw = {
            body,
            etag: `"${createHash('sha1').update(body).digest('hex')}"`,
        };
        this.cached = { key, raw };
        return raw;
    }

    async sourceOf(version: string): Promise<null | string> {
        if (!VERSION_ID.test(version)) return null;
        const source = path.join(this.sourcesDirectory, version);
        return (await isDirectory(source)) ? source : null;
    }

    async write(snapshot: BookSnapshot): Promise<void> {
        await mkdir(this.outputDirectory, { recursive: true });
        const temporary = path.join(
            this.outputDirectory,
            `.${SNAPSHOT_FILE}.${crypto.randomUUID()}.tmp`,
        );
        try {
            await writeFile(temporary, `${JSON.stringify(snapshot)}\n`);
            await rename(temporary, this.file);
        } catch (error) {
            await rm(temporary, { force: true });
            throw error;
        }
    }

    async writeBuild(
        build: BuildInfo,
        book: Omit<BookInfo, 'pageCount' | 'pageLabels'>,
        { checks, manifestSha }: BuildRefresh = {},
    ): Promise<BookSnapshot> {
        const existing = await this.read();
        const good = existing?.version ? existing : null;
        const hasOutline = (good?.entries.length ?? 0) > 0;
        const next = {
            ...(good === null
                ? emptySnapshot(book, build)
                : withBuild(good, build)),
            ...(checks !== undefined && { checks: [...checks] }),
            ...(manifestSha !== undefined && !hasOutline && { manifestSha }),
        };
        await this.write(next);
        return next;
    }
}

async function newestVersions(
    directory: string,
    current: string,
): Promise<ReadonlySet<string>> {
    const names = await readdir(directory);
    const others = names
        .flatMap((name) => versionOf(name) ?? [])
        .filter((version) => version !== current);
    const dated = await Promise.all(
        others.map(async (version) => ({
            modified:
                (await modifiedAt(path.join(directory, `${version}.pdf`))) ?? 0,
            version,
        })),
    );
    return new Set([
        current,
        ...dated
            .toSorted((a, b) => b.modified - a.modified)
            .slice(0, KEPT_VERSIONS - 1)
            .map(({ version }) => version),
    ]);
}

function parseJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

async function remove(target: string): Promise<void> {
    await rm(target, { force: true, recursive: true });
}

function versionOf(name: string): null | string {
    return VERSION_FILE.exec(name)?.groups?.id ?? null;
}
