import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';

import { z } from 'zod';

import { CONTENT_DIRECTORY } from '~/lib/book/editing/contentPath';
import {
    type MatchMode,
    PersianPattern,
} from '~/lib/book/search/PersianPattern';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { fixPdfText } from '~/server/book/PdfTextFixer';
import { SnapshotStore } from '~/server/book/SnapshotStore';
import { type TypstProjectOptions, TypstTool } from '~/server/book/TypstTool';

export interface HighlightRequest {
    readonly mode: MatchMode;
    readonly query: string;
    readonly version: string;
}

export interface HighlightResult {
    readonly hits: readonly PageHit[];
    readonly pdf: string;
}

interface PageHit {
    readonly page: number;
    readonly y: number;
}

interface Rendering {
    readonly nobodyWaits: AbortController;
    readonly result: Promise<HighlightResult>;
    waiting: number;
}

const HIGHLIGHT_CAPACITY = 20;
const MOST_MATCHES = 5000;
const CHAPTER_EXTENSION = '.md';
const HIGHLIGHT_FILE = /^[\da-f]{40}\.pdf$/u;
const PDF_EXTENSION = '.pdf';
const POSITION_SCALE = 100;
const HIT_QUERY =
    'query(<search-hit>).map(hit => { let at = hit.location().position(); (at.page, at.y / 1pt) })';

const hitsSchema = z.array(
    z.tuple([z.number().int().positive(), z.number().nonnegative()]),
);

export class HighlightService {
    static async open(): Promise<HighlightService> {
        const workspace = await BookWorkspace.open();
        return new HighlightService(
            workspace,
            SnapshotStore.sharedIn(workspace.outputDirectory),
        );
    }

    private readonly results = new Map<string, Rendering>();

    constructor(
        private readonly workspace: BookWorkspace,
        private readonly store: SnapshotStore,
        private readonly typst = new TypstTool(),
        private readonly capacity = HIGHLIGHT_CAPACITY,
    ) {}

    private forget(id: string, rendering: Rendering): void {
        if (this.results.get(id) === rendering) this.results.delete(id);
    }

    private async forgetOldest(): Promise<void> {
        const surplus = this.results.size - this.capacity;
        for (const id of this.results.keys().toArray().slice(0, surplus)) {
            this.results.delete(id);
        }
        const directory = this.store.highlightDirectory;
        const names = await fileNames(directory);
        const stale = names.filter(
            (name) =>
                HIGHLIGHT_FILE.test(name) &&
                !this.results.has(path.basename(name, PDF_EXTENSION)),
        );
        await Promise.all(
            stale.map((name) =>
                rm(path.join(directory, name), { force: true }),
            ),
        );
    }

    private async locate(project: TypstProjectOptions): Promise<PageHit[]> {
        const listed = hitsSchema.safeParse(
            await this.typst.eval(HIT_QUERY, project),
        );
        if (!listed.success) {
            throw new Error('typst did not list the highlighted words');
        }
        return listed.data.map(([page, y]) => ({
            page,
            y: Math.round(y * POSITION_SCALE) / POSITION_SCALE,
        }));
    }

    private projectOptions(
        source: string,
        pattern: PersianPattern,
        signal: AbortSignal,
    ): TypstProjectOptions {
        const wholeWord = pattern.toTypstWordRegex();
        return {
            ...this.workspace.typstProject(source),
            inputs: {
                highlight: pattern.toTypstRegex(),
                ...(wholeWord !== null && { 'highlight-word': wholeWord }),
            },
            signal,
        };
    }

    private async render(
        id: string,
        pattern: PersianPattern,
        project: TypstProjectOptions,
        version: string,
    ): Promise<HighlightResult> {
        if (pattern.occursMoreThan(MOST_MATCHES, await textsIn(project.root))) {
            throw new TooManyMatchesError();
        }
        const directory = this.store.highlightDirectory;
        await mkdir(directory, { recursive: true });
        const draft = path.join(directory, `.${id}.${randomUUID()}.pdf`);
        try {
            const hits = await this.locate(project);
            if (hits.length === 0) return { hits, pdf: version };
            const compiled = await this.typst.compile({
                ...project,
                output: draft,
            });
            if (compiled.exitCode !== 0) {
                throw new Error(
                    `typst could not compile the highlighted book: ${compiled.stderr.trim()}`,
                );
            }
            await fixPdfText(draft);
            await rename(draft, path.join(directory, `${id}.pdf`));
            return { hits, pdf: id };
        } finally {
            await rm(draft, { force: true });
        }
    }

    private start(
        id: string,
        pattern: PersianPattern,
        source: string,
        { version }: HighlightRequest,
    ): Rendering {
        const nobodyWaits = new AbortController();
        return {
            nobodyWaits,
            result: this.render(
                id,
                pattern,
                this.projectOptions(source, pattern, nobodyWaits.signal),
                version,
            ),
            waiting: 0,
        };
    }

    async highlight(
        request: HighlightRequest,
        signal: AbortSignal,
    ): Promise<HighlightResult | null> {
        const pattern = PersianPattern.compile(request.query, request.mode);
        const source = await this.store.sourceOf(request.version);
        if (pattern === null || source === null) return null;
        signal.throwIfAborted();
        const id = highlightId(request.version, pattern);
        const rendering =
            this.results.get(id) ?? this.start(id, pattern, source, request);
        this.results.delete(id);
        this.results.set(id, rendering);
        const leave = (): void => {
            rendering.waiting -= 1;
            if (rendering.waiting > 0) return;
            this.forget(id, rendering);
            rendering.nobodyWaits.abort();
        };
        rendering.waiting += 1;
        signal.addEventListener('abort', leave, { once: true });
        try {
            const result = await rendering.result;
            await this.forgetOldest();
            return result;
        } catch (error) {
            this.forget(id, rendering);
            throw error;
        } finally {
            signal.removeEventListener('abort', leave);
        }
    }
}

export class TooManyMatchesError extends Error {
    constructor() {
        super(
            `The search has more than ${MOST_MATCHES} matches; search for something more precise.`,
        );
        this.name = 'TooManyMatchesError';
    }
}

async function fileNames(directory: string): Promise<string[]> {
    try {
        return await readdir(directory);
    } catch {
        return [];
    }
}

function highlightId(version: string, pattern: PersianPattern): string {
    return createHash('sha1')
        .update(
            [
                version,
                pattern.toTypstRegex(),
                pattern.toTypstWordRegex() ?? '',
            ].join('\n'),
        )
        .digest('hex');
}

async function textsIn(root: string): Promise<string[]> {
    const folder = path.join(root, CONTENT_DIRECTORY);
    const names = await readdir(folder, { recursive: true });
    return Promise.all(
        names
            .filter((name) => name.endsWith(CHAPTER_EXTENSION))
            .map((name) => readFile(path.join(folder, name), 'utf8')),
    );
}
